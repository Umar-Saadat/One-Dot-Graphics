const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { asyncHandler } = require('./utils/asyncHandler');
const { validate } = require('./middleware/validate');
const { authenticate, authorize } = require('./middleware/auth');
const schemas = require('./validators/schemas');
function loadApi(mod, name) {
  const stored = globalThis.__odgApi && globalThis.__odgApi[name];
  const candidates = [mod, mod && mod.default, stored];
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'object' && Object.values(candidate).some((value) => typeof value === 'function')) {
      return candidate;
    }
  }
  return mod || {};
}

const auth = loadApi(require('./controllers/authController'), 'auth');
const users = loadApi(require('./controllers/userController'), 'users');
const customers = loadApi(require('./controllers/customerController'), 'customers');
const orders = loadApi(require('./controllers/orderController'), 'orders');
const jobs = loadApi(require('./controllers/jobController'), 'jobs');
const inventory = loadApi(require('./controllers/inventoryController'), 'inventory');
const documents = loadApi(require('./controllers/documentController'), 'documents');
const finance = loadApi(require('./controllers/financeController'), 'finance');
const dashboard = loadApi(require('./controllers/dashboardController'), 'dashboard');
const reports = loadApi(require('./controllers/reportController'), 'reports');
const system = loadApi(require('./controllers/systemController'), 'system');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1);
if (process.env.VERCEL) {
  app.use((req, res, next) => {
    const url = req.url || '/';
    if (url !== '/api' && !url.startsWith('/api/') && !url.startsWith('/api?')) {
      req.url = `/api${url.startsWith('/') ? url : `/${url}`}`;
    }
    next();
  });
}
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

let databaseReady = null;
function prepareDatabase() {
  if (!process.env.VERCEL) return Promise.resolve();
  if (!databaseReady) {
    databaseReady = (async () => {
      const { migrate } = require('./database/migrate');
      const { syncSequences } = require('./services/sequences');
      await migrate();
      try {
        await syncSequences();
      } catch (error) {
        console.warn('Sequence sync skipped:', error.message);
      }
    })().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  return databaseReady;
}

if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      await prepareDatabase();
      next();
    } catch (error) {
      next(error);
    }
  });
}

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please wait a few minutes.' },
});
const wrap = (handler) => asyncHandler(handler);

router.post('/auth/login', loginLimiter, validate(schemas.loginSchema), wrap(auth.login));
router.post('/auth/forgot-password', loginLimiter, wrap(auth.forgotPassword));
router.use(authenticate);
router.get('/auth/me', wrap(auth.me));
router.post('/auth/logout', wrap(auth.logout));
router.post('/auth/change-password', validate(schemas.passwordSchema), wrap(auth.changePassword));
router.get('/dashboard', authorize('dashboard.view'), wrap(dashboard.dashboard));
router.get('/search', wrap(dashboard.search));
router.get('/users', authorize('users.view'), wrap(users.listUsers));
router.post('/users', authorize('users.create'), validate(schemas.userSchema), wrap(users.createUser));
router.put('/users/:id', authorize('users.update'), validate(schemas.userSchema), wrap(users.updateUser));
router.delete('/users/:id', authorize('users.delete'), wrap(users.removeUser));
router.get('/roles', authorize('users.view'), wrap(users.listRoles));
router.get('/permissions', authorize('users.view'), wrap(users.listPermissions));
router.put('/roles/:id/permissions', authorize('users.update'), validate(schemas.rolePermissionSchema), wrap(users.updateRolePermissions));
router.get('/customers', authorize('customers.view'), wrap(customers.listCustomers));
router.get('/customers/:id', authorize('customers.view'), wrap(customers.getCustomer));
router.post('/customers', authorize('customers.create'), validate(schemas.customerSchema), wrap(customers.createCustomer));
router.put('/customers/:id', authorize('customers.update'), validate(schemas.customerSchema), wrap(customers.updateCustomer));
router.delete('/customers/:id', authorize('customers.delete'), wrap(customers.removeCustomer));
router.get('/orders', authorize('orders.view'), wrap(orders.listOrders));
router.get('/orders/:id', authorize('orders.view'), wrap(orders.getOrder));
router.post('/orders', authorize('orders.create'), validate(schemas.documentSchema), wrap(orders.createOrder));
router.put('/orders/:id', authorize('orders.update'), validate(schemas.documentSchema), wrap(orders.updateOrder));
router.patch('/orders/:id/status', authorize('orders.update'), validate(schemas.statusSchema), wrap(orders.updateStatus));
router.delete('/orders/:id', authorize('orders.delete'), wrap(orders.removeOrder));
router.get('/printing-jobs', authorize('jobs.view'), wrap(jobs.listJobs));
router.get('/printing-jobs/:id', authorize('jobs.view'), wrap(jobs.getJob));
router.post('/printing-jobs', authorize('jobs.create'), validate(schemas.jobSchema), wrap(jobs.createJob));
router.put('/printing-jobs/:id', authorize('jobs.update'), validate(schemas.jobSchema), wrap(jobs.updateJob));
router.patch('/printing-jobs/:id/status', authorize('jobs.update'), validate(schemas.statusSchema), wrap(jobs.updateJobStatus));
router.delete('/printing-jobs/:id', authorize('jobs.delete'), wrap(jobs.removeJob));
router.get('/inventory/stats', authorize('inventory.view'), wrap(inventory.inventoryStats));
router.get('/inventory/movements', authorize('inventory.view'), wrap(inventory.listMovements));
router.get('/inventory', authorize('inventory.view'), wrap(inventory.listInventory));
router.post('/inventory', authorize('inventory.create'), validate(schemas.inventorySchema), wrap(inventory.createItem));
router.put('/inventory/:id', authorize('inventory.update'), validate(schemas.inventorySchema), wrap(inventory.updateItem));
router.post('/inventory/:id/adjust', authorize('inventory.update'), validate(schemas.adjustSchema), wrap(inventory.adjustItem));
router.delete('/inventory/:id', authorize('inventory.delete'), wrap(inventory.removeItem));
router.get('/purchases', authorize('purchases.view', 'inventory.view'), wrap(inventory.listPurchases));
router.post('/purchases', authorize('purchases.create'), validate(schemas.purchaseSchema), wrap(inventory.createPurchase));
router.get('/suppliers', authorize('inventory.view', 'purchases.view'), wrap(inventory.listSuppliers));
router.post('/suppliers', authorize('purchases.create', 'inventory.create'), validate(schemas.supplierSchema), wrap(inventory.createSupplier));
router.put('/suppliers/:id', authorize('inventory.update'), validate(schemas.supplierSchema), wrap(inventory.updateSupplier));
router.delete('/suppliers/:id', authorize('inventory.delete'), wrap(inventory.removeSupplier));
router.get('/products', authorize('products.manage', 'orders.view', 'orders.create', 'quotations.view'), wrap(inventory.listProducts));
router.post('/products', authorize('products.manage'), validate(schemas.productSchema), wrap(inventory.createProduct));
router.put('/products/:id', authorize('products.manage'), validate(schemas.productSchema), wrap(inventory.updateProduct));
router.delete('/products/:id', authorize('products.manage'), wrap(inventory.removeProduct));
router.get('/categories', authorize('inventory.view', 'products.manage', 'orders.view'), wrap(inventory.listCategories));
router.get('/quotations', authorize('quotations.view'), wrap(documents.listQuotations));
router.get('/quotations/:id', authorize('quotations.view'), wrap(documents.getQuotation));
router.post('/quotations', authorize('quotations.create'), validate(schemas.documentSchema), wrap(documents.createQuotation));
router.put('/quotations/:id', authorize('quotations.update'), validate(schemas.documentSchema), wrap(documents.updateQuotation));
router.post('/quotations/:id/convert', authorize('orders.create'), wrap(documents.convertQuotation));
router.delete('/quotations/:id', authorize('quotations.delete'), wrap(documents.removeQuotation));
router.get('/invoices', authorize('invoices.view'), wrap(documents.listInvoices));
router.get('/invoices/:id/pdf', authorize('invoices.view'), wrap(documents.invoicePdf));
router.get('/invoices/:id', authorize('invoices.view'), wrap(documents.getInvoice));
router.post('/invoices', authorize('invoices.create'), validate(schemas.documentSchema), wrap(documents.createInvoice));
router.post('/invoices/from-order/:orderId', authorize('invoices.create'), wrap(documents.invoiceFromOrder));
router.put('/invoices/:id', authorize('invoices.update'), validate(schemas.documentSchema), wrap(documents.updateInvoice));
router.delete('/invoices/:id', authorize('invoices.delete'), wrap(documents.removeInvoice));
router.get('/payments', authorize('payments.view'), wrap(finance.listPayments));
router.post('/payments', authorize('payments.create'), validate(schemas.paymentSchema), wrap(finance.createPayment));
router.delete('/payments/:id', authorize('payments.delete'), wrap(finance.removePayment));
router.get('/expenses', authorize('expenses.view'), wrap(finance.listExpenses));
router.post('/expenses', authorize('expenses.create'), validate(schemas.expenseSchema), wrap(finance.createExpense));
router.put('/expenses/:id', authorize('expenses.update'), validate(schemas.expenseSchema), wrap(finance.updateExpense));
router.delete('/expenses/:id', authorize('expenses.delete'), wrap(finance.removeExpense));
router.get('/employees', authorize('employees.view', 'jobs.view'), wrap(finance.listEmployees));
router.get('/employees/:id', authorize('employees.view'), wrap(finance.getEmployee));
router.post('/employees', authorize('employees.create'), validate(schemas.employeeSchema), wrap(finance.createEmployee));
router.put('/employees/:id', authorize('employees.update'), validate(schemas.employeeSchema), wrap(finance.updateEmployee));
router.delete('/employees/:id', authorize('employees.delete'), wrap(finance.removeEmployee));
router.get('/reports/:type', authorize('reports.view'), wrap(reports.report));
router.get('/notifications', authorize('notifications.view'), wrap(system.listNotifications));
router.patch('/notifications/read-all', authorize('notifications.view'), wrap(system.markAllNotifications));
router.patch('/notifications/:id/read', authorize('notifications.view'), wrap(system.markNotification));
router.get('/activity-logs', authorize('logs.view'), wrap(system.listActivity));
router.get('/settings', authorize('settings.view'), wrap(system.getSettings));
router.put('/settings', authorize('settings.update'), validate(schemas.settingsSchema), wrap(system.updateSettings));

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});
app.use('/api', router);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
