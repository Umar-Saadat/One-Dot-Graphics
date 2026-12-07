import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { GuestRoute, ProtectedRoute } from '@/routes/ProtectedRoute';
import { AppLayout } from '@/layouts/AppLayout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Customers from '@/pages/Customers';
import CustomerProfile from '@/pages/CustomerProfile';
import Orders from '@/pages/Orders';
import OrderDetail from '@/pages/OrderDetail';
import Inventory from '@/pages/Inventory';
import StockMovements from '@/pages/StockMovements';
import Purchases from '@/pages/Purchases';
import PrintingJobs from '@/pages/PrintingJobs';
import Products from '@/pages/Products';
import Quotations from '@/pages/Quotations';
import Invoices from '@/pages/Invoices';
import InvoiceView from '@/pages/InvoiceView';
import Payments from '@/pages/Payments';
import Expenses from '@/pages/Expenses';
import Reports from '@/pages/Reports';
import Employees from '@/pages/Employees';
import UsersRoles from '@/pages/UsersRoles';
import Settings from '@/pages/Settings';
import Notifications from '@/pages/Notifications';
import ActivityLogs from '@/pages/ActivityLogs';
import Sales from '@/pages/Sales';
import Finance from '@/pages/Finance';
import Profile from '@/pages/Profile';
import { useAuth } from '@/context/AuthContext';

function Gate({ allow, finance, children }) {
  const { can, seesFinance, elevated } = useAuth();
  const ok = elevated || (finance ? seesFinance : allow.some((code) => can(code)));
  if (!ok) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-extrabold">This module is restricted</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Your account can open the work assigned to it. Financial and admin tools stay closed.</p>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<GuestRoute />}>
                <Route path="/login" element={<Login />} />
              </Route>
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/customers" element={<Customers />} />
                  <Route path="/customers/:id" element={<CustomerProfile />} />
                  <Route path="/orders" element={<Orders />} />
                  <Route path="/sales" element={<Sales />} />
                  <Route path="/orders/:id" element={<OrderDetail />} />
                  <Route path="/inventory" element={<Inventory />} />
                  <Route path="/inventory/movements" element={<StockMovements />} />
                  <Route path="/inventory/purchases" element={<Purchases />} />
                  <Route path="/production/jobs" element={<PrintingJobs />} />
                  <Route path="/tasks" element={<PrintingJobs />} />
                  <Route path="/production/products" element={<Products />} />
                  <Route path="/quotations" element={<Quotations />} />
                  <Route path="/invoices" element={<Invoices />} />
                  <Route path="/invoices/:id" element={<InvoiceView />} />
                  <Route path="/payments" element={<Gate finance><Payments /></Gate>} />
                  <Route path="/expenses" element={<Gate finance><Expenses /></Gate>} />
                  <Route path="/finance" element={<Gate finance><Finance /></Gate>} />
                  <Route path="/reports" element={<Gate allow={['reports.view']}><Reports /></Gate>} />
                  <Route path="/employees" element={<Gate allow={['employees.view']}><Employees /></Gate>} />
                  <Route path="/users" element={<Gate allow={['users.view']}><UsersRoles /></Gate>} />
                  <Route path="/settings" element={<Gate allow={['settings.view']}><Settings /></Gate>} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/logs" element={<Gate allow={['logs.view']}><ActivityLogs /></Gate>} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
