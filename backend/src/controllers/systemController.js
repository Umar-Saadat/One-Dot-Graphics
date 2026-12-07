const { query } = require('../config/db');
const { paging, likeTerm, meta } = require('../utils/helpers');

async function listNotifications(req, res) {
  const page = paging(req.query, { created_at: 'created_at' }, 'created_at');
  const params = [req.user.id];
  let where = '(user_id IS NULL OR user_id = $1)';
  if (req.query.unread === 'true') where += ' AND is_read = FALSE';
  const total = await query(`SELECT COUNT(*) FROM notifications WHERE ${where}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    params
  );
  const unread = await query(
    `SELECT COUNT(*) FROM notifications WHERE is_read = FALSE AND (user_id IS NULL OR user_id = $1)`,
    [req.user.id]
  );
  res.json({ success: true, data: rows, meta: { ...meta(page.page, page.limit, total.rows[0].count), unread: Number(unread.rows[0].count) } });
}

async function markNotification(req, res) {
  await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND (user_id IS NULL OR user_id = $2)', [req.params.id, req.user.id]);
  res.json({ success: true, message: 'Notification updated.' });
}

async function markAllNotifications(req, res) {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id IS NULL OR user_id = $1', [req.user.id]);
  res.json({ success: true, message: 'All notifications marked read.' });
}

async function listActivity(req, res) {
  const page = paging(req.query, { created_at: 'a.created_at' }, 'a.created_at');
  const params = [];
  const where = [];
  if (req.query.module) {
    params.push(req.query.module);
    where.push(`a.module = $${params.length}`);
  }
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(a.details ILIKE $${params.length} ESCAPE '\\' OR a.action ILIKE $${params.length} ESCAPE '\\' OR u.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT a.*, u.name AS user_name
     FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id
     ${clause}
     ORDER BY a.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getSettings(req, res) {
  const { rows } = await query('SELECT key, value FROM settings ORDER BY key');
  res.json({ success: true, data: Object.fromEntries(rows.map((row) => [row.key, row.value])) });
}

async function updateSettings(req, res) {
  const entries = Object.entries(req.body).filter(([, value]) => value !== undefined);
  for (const [key, value] of entries) {
    await query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, String(value)]
    );
  }
  const { rows } = await query('SELECT key, value FROM settings ORDER BY key');
  res.json({ success: true, message: 'Settings saved.', data: Object.fromEntries(rows.map((row) => [row.key, row.value])) });
}

module.exports = {
  listNotifications, markNotification, markAllNotifications, listActivity, getSettings, updateSettings,
};
