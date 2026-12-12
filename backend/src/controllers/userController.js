const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta } = require('../utils/helpers');
const { logActivity } = require('../services/activity');

const sorts = {
  name: 'u.name',
  email: 'u.email',
  created_at: 'u.created_at',
};

async function listUsers(req, res) {
  const page = paging(req.query, sorts, 'u.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(u.name ILIKE $${params.length} ESCAPE '\\' OR u.email ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.role) {
    params.push(req.query.role);
    where.push(`r.name = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.phone, u.status, u.last_login, u.created_at,
            r.id AS role_id, r.name AS role, r.label AS role_label
     FROM users u
     JOIN roles r ON r.id = u.role_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function createUser(req, res) {
  if (!req.body.password) throw httpError(400, 'Password is required.');
  const passwordHash = await bcrypt.hash(req.body.password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role_id, phone, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, email, phone, status, role_id, created_at`,
    [req.body.name, req.body.email.toLowerCase(), passwordHash, req.body.roleId, req.body.phone, req.body.status || 'active']
  );
  await logActivity({ query }, { userId: req.user.id, action: 'create', module: 'users', entityId: rows[0].id, details: `User ${rows[0].email} created` });
  res.status(201).json({ success: true, message: 'User created.', data: rows[0] });
}

async function updateUser(req, res) {
  const existing = await query(
    `SELECT u.id, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
    [req.params.id]
  );
  if (!existing.rows[0]) throw httpError(404, 'User not found.');
  const nextRole = await query('SELECT name FROM roles WHERE id = $1', [req.body.roleId]);
  if (!nextRole.rows[0]) throw httpError(400, 'Choose a valid role.');
  const becomingInactive = (req.body.status || 'active') !== 'active';
  const leavingAdmin = existing.rows[0].role === 'admin' && (nextRole.rows[0].name !== 'admin' || becomingInactive);
  if (leavingAdmin) {
    const admins = await query(
      `SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id
       WHERE r.name = 'admin' AND u.status = 'active' AND u.id <> $1`,
      [req.params.id]
    );
    if (Number(admins.rows[0].count) === 0) throw httpError(400, 'Keep at least one active administrator.');
  }
  const { rows } = await query(
    `UPDATE users
     SET name = $1, email = $2, role_id = $3, phone = $4, status = $5
     WHERE id = $6
     RETURNING id, name, email, phone, status, role_id`,
    [req.body.name, req.body.email.toLowerCase(), req.body.roleId, req.body.phone, req.body.status || 'active', req.params.id]
  );
  if (req.body.password) {
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, req.params.id]);
  }
  await logActivity({ query }, { userId: req.user.id, action: 'update', module: 'users', entityId: rows[0].id, details: `User ${rows[0].email} updated` });
  res.json({ success: true, message: 'User updated.', data: rows[0] });
}

async function removeUser(req, res) {
  if (Number(req.params.id) === req.user.id) throw httpError(400, 'You cannot delete your own account.');
  const existing = await query(
    `SELECT u.id, u.email, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
    [req.params.id]
  );
  if (!existing.rows[0]) throw httpError(404, 'User not found.');
  if (existing.rows[0].role === 'admin') {
    const admins = await query(
      `SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.id <> $1`,
      [req.params.id]
    );
    if (Number(admins.rows[0].count) === 0) throw httpError(400, 'Keep at least one administrator.');
  }
  await query('DELETE FROM users WHERE id = $1', [req.params.id]);
  await logActivity({ query }, { userId: req.user.id, action: 'delete', module: 'users', entityId: req.params.id, details: `User ${existing.rows[0].email} deleted` });
  res.json({ success: true, message: 'User deleted.' });
}

async function listRoles(req, res) {
  const { rows } = await query(
    `SELECT r.id, r.name, r.label, r.description,
            COALESCE(json_agg(json_build_object('id', p.id, 'code', p.code, 'module', p.module, 'action', p.action))
              FILTER (WHERE p.id IS NOT NULL), '[]') AS permissions
     FROM roles r
     LEFT JOIN role_permissions rp ON rp.role_id = r.id
     LEFT JOIN permissions p ON p.id = rp.permission_id
     GROUP BY r.id
     ORDER BY r.id`
  );
  res.json({ success: true, data: rows });
}

async function listPermissions(req, res) {
  const { rows } = await query('SELECT id, code, module, action, description FROM permissions ORDER BY module, action');
  res.json({ success: true, data: rows });
}

async function updateRolePermissions(req, res) {
  const role = await query('SELECT id, name FROM roles WHERE id = $1', [req.params.id]);
  if (!role.rows[0]) throw httpError(404, 'Role not found.');
  if (role.rows[0].name === 'admin') throw httpError(400, 'Administrator access stays complete.');
  const client = await require('../config/db').pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM role_permissions WHERE role_id = $1', [req.params.id]);
    if (req.body.permissionIds.length) {
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT $1, id FROM permissions WHERE id = ANY($2::int[])`,
        [req.params.id, req.body.permissionIds]
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  await logActivity({ query }, { userId: req.user.id, action: 'update', module: 'roles', entityId: req.params.id, details: 'Staff permissions updated' });
  res.json({ success: true, message: 'Permissions updated.' });
}

module.exports = { listUsers, createUser, updateUser, removeUser, listRoles, listPermissions, updateRolePermissions };
