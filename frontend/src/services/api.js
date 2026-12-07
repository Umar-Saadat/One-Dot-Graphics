import axios from 'axios';

export function authToken() {
  return localStorage.getItem('odg_token') || sessionStorage.getItem('odg_token') || '';
}

export function clearAuthToken() {
  localStorage.removeItem('odg_token');
  sessionStorage.removeItem('odg_token');
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

http.interceptors.request.use((config) => {
  const token = authToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.includes('/auth/login')) {
      clearAuthToken();
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);

export const api = {
  login: (body) => http.post('/auth/login', body),
  logout: () => http.post('/auth/logout'),
  forgotPassword: (email) => http.post('/auth/forgot-password', { email }),
  me: () => http.get('/auth/me'),
  changePassword: (body) => http.post('/auth/change-password', body),
  dashboard: (rangeOrParams) => http.get('/dashboard', { params: typeof rangeOrParams === 'string' ? { range: rangeOrParams } : rangeOrParams }),
  search: (q) => http.get('/search', { params: { q } }),
  customers: (params) => http.get('/customers', { params }),
  customer: (id) => http.get(`/customers/${id}`),
  saveCustomer: (body, id) => (id ? http.put(`/customers/${id}`, body) : http.post('/customers', body)),
  deleteCustomer: (id) => http.delete(`/customers/${id}`),
  orders: (params) => http.get('/orders', { params }),
  order: (id) => http.get(`/orders/${id}`),
  saveOrder: (body, id) => (id ? http.put(`/orders/${id}`, body) : http.post('/orders', body)),
  orderStatus: (id, status) => http.patch(`/orders/${id}/status`, { status }),
  deleteOrder: (id) => http.delete(`/orders/${id}`),
  jobs: (params) => http.get('/printing-jobs', { params }),
  job: (id) => http.get(`/printing-jobs/${id}`),
  saveJob: (body, id) => (id ? http.put(`/printing-jobs/${id}`, body) : http.post('/printing-jobs', body)),
  jobStatus: (id, status) => http.patch(`/printing-jobs/${id}/status`, { status }),
  deleteJob: (id) => http.delete(`/printing-jobs/${id}`),
  inventory: (params) => http.get('/inventory', { params }),
  inventoryStats: () => http.get('/inventory/stats'),
  saveInventory: (body, id) => (id ? http.put(`/inventory/${id}`, body) : http.post('/inventory', body)),
  adjustInventory: (id, body) => http.post(`/inventory/${id}/adjust`, body),
  deleteInventory: (id) => http.delete(`/inventory/${id}`),
  movements: (params) => http.get('/inventory/movements', { params }),
  purchases: (params) => http.get('/purchases', { params }),
  createPurchase: (body) => http.post('/purchases', body),
  suppliers: () => http.get('/suppliers'),
  saveSupplier: (body, id) => (id ? http.put(`/suppliers/${id}`, body) : http.post('/suppliers', body)),
  deleteSupplier: (id) => http.delete(`/suppliers/${id}`),
  products: (params) => http.get('/products', { params }),
  saveProduct: (body, id) => (id ? http.put(`/products/${id}`, body) : http.post('/products', body)),
  deleteProduct: (id) => http.delete(`/products/${id}`),
  categories: (type) => http.get('/categories', { params: { type } }),
  quotations: (params) => http.get('/quotations', { params }),
  quotation: (id) => http.get(`/quotations/${id}`),
  saveQuotation: (body, id) => (id ? http.put(`/quotations/${id}`, body) : http.post('/quotations', body)),
  convertQuotation: (id) => http.post(`/quotations/${id}/convert`),
  deleteQuotation: (id) => http.delete(`/quotations/${id}`),
  invoices: (params) => http.get('/invoices', { params }),
  invoice: (id) => http.get(`/invoices/${id}`),
  saveInvoice: (body, id) => (id ? http.put(`/invoices/${id}`, body) : http.post('/invoices', body)),
  invoiceFromOrder: (orderId) => http.post(`/invoices/from-order/${orderId}`),
  deleteInvoice: (id) => http.delete(`/invoices/${id}`),
  payments: (params) => http.get('/payments', { params }),
  createPayment: (body) => http.post('/payments', body),
  deletePayment: (id) => http.delete(`/payments/${id}`),
  expenses: (params) => http.get('/expenses', { params }),
  saveExpense: (body, id) => (id ? http.put(`/expenses/${id}`, body) : http.post('/expenses', body)),
  deleteExpense: (id) => http.delete(`/expenses/${id}`),
  employees: (params) => http.get('/employees', { params }),
  employee: (id) => http.get(`/employees/${id}`),
  saveEmployee: (body, id) => (id ? http.put(`/employees/${id}`, body) : http.post('/employees', body)),
  deleteEmployee: (id) => http.delete(`/employees/${id}`),
  users: (params) => http.get('/users', { params }),
  saveUser: (body, id) => (id ? http.put(`/users/${id}`, body) : http.post('/users', body)),
  deleteUser: (id) => http.delete(`/users/${id}`),
  roles: () => http.get('/roles'),
  permissions: () => http.get('/permissions'),
  saveRolePermissions: (id, permissionIds) => http.put(`/roles/${id}/permissions`, { permissionIds }),
  report: (type, params) => http.get(`/reports/${type}`, { params }),
  notifications: (params) => http.get('/notifications', { params }),
  readNotification: (id) => http.patch(`/notifications/${id}/read`),
  readAllNotifications: () => http.patch('/notifications/read-all'),
  logs: (params) => http.get('/activity-logs', { params }),
  settings: () => http.get('/settings'),
  saveSettings: (body) => http.put('/settings', body),
  download: (url, params) => http.get(url, { params: { format: 'csv', ...params }, responseType: 'blob' }),
};
