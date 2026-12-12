-- Empty client database: roles, permissions, and company settings only.
-- No customers, products, stock, orders, invoices, payments, or employees.

INSERT INTO roles (name, label, description) VALUES
  ('admin', 'Administrator', 'Full access to every module'),
  ('staff', 'Staff', 'Restricted access to assigned daily work'),
  ('super_admin', 'Super Admin', 'Owner access for the whole press')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (code, module, action, description) VALUES
  ('dashboard.view', 'dashboard', 'view', 'View the business dashboard'),
  ('customers.view', 'customers', 'view', 'View customers'),
  ('customers.create', 'customers', 'create', 'Add customers'),
  ('customers.update', 'customers', 'update', 'Edit customers'),
  ('customers.delete', 'customers', 'delete', 'Delete customers'),
  ('orders.view', 'orders', 'view', 'View orders'),
  ('orders.create', 'orders', 'create', 'Create orders'),
  ('orders.update', 'orders', 'update', 'Update orders'),
  ('orders.delete', 'orders', 'delete', 'Delete orders'),
  ('jobs.view', 'jobs', 'view', 'View printing jobs'),
  ('jobs.create', 'jobs', 'create', 'Create printing jobs'),
  ('jobs.update', 'jobs', 'update', 'Update printing jobs'),
  ('jobs.delete', 'jobs', 'delete', 'Delete printing jobs'),
  ('inventory.view', 'inventory', 'view', 'View inventory'),
  ('inventory.create', 'inventory', 'create', 'Add stock items'),
  ('inventory.update', 'inventory', 'update', 'Update stock'),
  ('inventory.delete', 'inventory', 'delete', 'Delete stock items'),
  ('purchases.view', 'purchases', 'view', 'View purchases'),
  ('purchases.create', 'purchases', 'create', 'Record purchases'),
  ('quotations.view', 'quotations', 'view', 'View quotations'),
  ('quotations.create', 'quotations', 'create', 'Create quotations'),
  ('quotations.update', 'quotations', 'update', 'Update quotations'),
  ('quotations.delete', 'quotations', 'delete', 'Delete quotations'),
  ('invoices.view', 'invoices', 'view', 'View invoices'),
  ('invoices.create', 'invoices', 'create', 'Create invoices'),
  ('invoices.update', 'invoices', 'update', 'Update invoices'),
  ('invoices.delete', 'invoices', 'delete', 'Delete invoices'),
  ('payments.view', 'payments', 'view', 'View payments'),
  ('payments.create', 'payments', 'create', 'Record payments'),
  ('payments.delete', 'payments', 'delete', 'Delete payments'),
  ('expenses.view', 'expenses', 'view', 'View expenses'),
  ('expenses.create', 'expenses', 'create', 'Record expenses'),
  ('expenses.update', 'expenses', 'update', 'Update expenses'),
  ('expenses.delete', 'expenses', 'delete', 'Delete expenses'),
  ('employees.view', 'employees', 'view', 'View employees'),
  ('employees.create', 'employees', 'create', 'Add employees'),
  ('employees.update', 'employees', 'update', 'Update employees'),
  ('employees.delete', 'employees', 'delete', 'Delete employees'),
  ('users.view', 'users', 'view', 'View users'),
  ('users.create', 'users', 'create', 'Add users'),
  ('users.update', 'users', 'update', 'Update users'),
  ('users.delete', 'users', 'delete', 'Delete users'),
  ('reports.view', 'reports', 'view', 'View reports'),
  ('reports.export', 'reports', 'export', 'Export reports'),
  ('settings.view', 'settings', 'view', 'View settings'),
  ('settings.update', 'settings', 'update', 'Update settings'),
  ('notifications.view', 'notifications', 'view', 'View notifications'),
  ('logs.view', 'logs', 'view', 'View system logs'),
  ('products.manage', 'products', 'manage', 'Manage the product catalog')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name IN ('admin', 'super_admin')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
  'dashboard.view',
  'customers.view', 'customers.create', 'customers.update',
  'orders.view', 'orders.update',
  'jobs.view', 'jobs.update',
  'inventory.view',
  'invoices.view', 'invoices.create',
  'payments.create',
  'reports.view',
  'notifications.view'
)
WHERE r.name = 'staff'
ON CONFLICT DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('company_name', 'One Dot Graphics'),
  ('tagline', 'Design • Print • Grow'),
  ('phone', ''),
  ('email', ''),
  ('address', 'Wah Cantt, Pakistan'),
  ('tax_rate', '0'),
  ('currency', 'PKR'),
  ('invoice_footer', 'Thank you for printing with One Dot Graphics.'),
  ('demo_mode', 'false')
ON CONFLICT (key) DO NOTHING;
