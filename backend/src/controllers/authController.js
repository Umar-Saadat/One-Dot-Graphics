const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { logActivity, notify } = require('../services/activity');

async function loadUser(id) {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.status, r.name AS role, r.label AS role_label,
            COALESCE(array_agg(p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN role_permissions rp ON rp.role_id = r.id
     LEFT JOIN permissions p ON p.id = rp.permission_id
     WHERE u.id = $1
     GROUP BY u.id, r.name, r.label`,
    [id]
  );
  const user = rows[0];
  if (!user) return null;
  const demo = await query(`SELECT value FROM settings WHERE key = 'demo_mode'`);
  return {
    demoMode: demo.rows[0]?.value === 'true',
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    role: user.role,
    roleLabel: user.role_label,
    permissions: user.permissions,
  };
}

async function login(req, res) {
  const email = req.body.email.toLowerCase();
  const { rows } = await query(
    `SELECT id, password_hash, status FROM users WHERE lower(email) = $1`,
    [email]
  );
  const account = rows[0];
  const matches = account ? await bcrypt.compare(req.body.password, account.password_hash) : false;
  if (!account || !matches) throw httpError(401, 'Email or password is incorrect.');
  if (account.status !== 'active') throw httpError(403, 'This account is inactive. Ask an administrator.');

  await query('UPDATE users SET last_login = NOW() WHERE id = $1', [account.id]);
  const user = await loadUser(account.id);
  const token = jwt.sign({ id: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  await logActivity(require('../config/db').pool, {
    userId: user.id,
    action: 'login',
    module: 'auth',
    entityId: user.id,
    details: `${user.name} signed in`,
  });
  res.json({ success: true, message: 'Welcome back.', data: { token, user } });
}

async function me(req, res) {
  const user = await loadUser(req.user.id);
  res.json({ success: true, data: user });
}

async function logout(req, res) {
  await logActivity(require('../config/db').pool, {
    userId: req.user.id,
    action: 'logout',
    module: 'auth',
    entityId: req.user.id,
    details: `${req.user.name} signed out`,
  });
  res.json({ success: true, message: 'Signed out.' });
}

async function forgotPassword(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw httpError(400, 'Enter the email on the account.');
  const { rows } = await query('SELECT id FROM users WHERE lower(email) = $1', [email]);
  if (rows[0]) {
    const admins = await query(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name IN ('admin', 'super_admin') AND u.status = 'active'`
    );
    for (const admin of admins.rows) {
      await notify(require('../config/db').pool, {
        userId: admin.id,
        title: 'Password reset request',
        message: `A password reset was requested for ${email}. Reset it from Users & Roles.`,
        type: 'warning',
      });
    }
  }
  res.json({ success: true, message: 'If that account exists, an administrator has been asked to reset the password.' });
}

async function changePassword(req, res) {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const matches = await bcrypt.compare(req.body.currentPassword, rows[0].password_hash);
  if (!matches) throw httpError(400, 'Current password is incorrect.');
  const passwordHash = await bcrypt.hash(req.body.newPassword, 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, req.user.id]);
  await logActivity(require('../config/db').pool, {
    userId: req.user.id,
    action: 'update',
    module: 'auth',
    entityId: req.user.id,
    details: 'Password changed',
  });
  res.json({ success: true, message: 'Password updated.' });
}

module.exports = { login, me, logout, forgotPassword, changePassword };
