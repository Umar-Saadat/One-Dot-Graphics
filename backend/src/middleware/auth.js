const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    return res.status(401).json({ success: false, message: 'Please log in to continue.' });
  }
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.phone, u.status, r.name AS role, r.label AS role_label,
              COALESCE(array_agg(p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
       WHERE u.id = $1
       GROUP BY u.id, r.name, r.label`,
      [payload.id]
    );
    const user = rows[0];
    if (!user || user.status !== 'active') {
      return res.status(401).json({ success: false, message: 'This account is not active.' });
    }
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      roleLabel: user.role_label,
      permissions: user.permissions,
    };
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Your session has expired. Please log in again.' });
  }
}

function authorize(...codes) {
  return (req, res, next) => {
    if (req.user.role === 'admin' || req.user.role === 'super_admin') return next();
    const allowed = codes.some((code) => req.user.permissions.includes(code));
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'You do not have permission to do that.' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };
