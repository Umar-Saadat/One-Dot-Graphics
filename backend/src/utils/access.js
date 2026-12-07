function isPrivileged(user) {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

function seesFinance(user) {
  if (!user) return false;
  if (isPrivileged(user)) return true;
  return user.permissions.includes('expenses.view') || user.permissions.includes('payments.view');
}

function canExport(user) {
  if (!user) return false;
  if (isPrivileged(user)) return true;
  return user.permissions.includes('reports.export');
}

module.exports = { isPrivileged, seesFinance, canExport };
