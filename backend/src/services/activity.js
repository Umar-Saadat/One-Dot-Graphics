const { pool } = require('../config/db');

async function logActivity(runner, { userId, action, module, entityId, details }) {
  await runner.query(
    `INSERT INTO activity_logs (user_id, action, module, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId || null, action, module, entityId ? String(entityId) : null, details || null]
  );
}

async function notify(runner, { title, message, type = 'info', userId = null }) {
  await runner.query(
    `INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)`,
    [userId, title, message, type]
  );
}

async function flagLowStock(runner, item) {
  if (!item || Number(item.quantity) > Number(item.min_quantity)) return;
  const { rows } = await runner.query(
    `SELECT id FROM notifications
     WHERE title = 'Low Stock Alert' AND message ILIKE $1 AND created_at > NOW() - interval '12 hours'
     LIMIT 1`,
    [`%${item.name}%`]
  );
  if (rows[0]) return;
  const state = Number(item.quantity) <= 0 ? 'out of stock' : 'running low';
  await notify(runner, {
    title: 'Low Stock Alert',
    message: `${item.name} is ${state}.`,
    type: 'warning',
  });
}

async function flagAdvanceBalances(runner = pool) {
  const { rows } = await runner.query(
    `SELECT i.invoice_no, c.name AS customer_name, i.total, COALESCE(SUM(p.amount), 0) AS paid
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     JOIN payments p ON p.invoice_id = i.id
     WHERE i.status = 'partial'
     GROUP BY i.id, i.invoice_no, c.name, i.total
     HAVING MIN(p.payment_date) <= CURRENT_DATE - 7
        AND COALESCE(SUM(p.amount), 0) + 0.001 < i.total`
  );
  if (!rows.length) return;
  const admins = await runner.query(
    `SELECT u.id FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.name IN ('admin', 'super_admin') AND u.status = 'active'`
  );
  for (const row of rows) {
    const existing = await runner.query(
      `SELECT id FROM notifications
       WHERE title = 'Unpaid balance after advance' AND message ILIKE $1
       LIMIT 1`,
      [`%${row.invoice_no}%`]
    );
    if (existing.rows[0]) continue;
    const remaining = Number(row.total) - Number(row.paid);
    const message = `${row.invoice_no} for ${row.customer_name} still has PKR ${remaining.toLocaleString('en-PK')} unpaid, 7 days after the advance.`;
    for (const admin of admins.rows) {
      await notify(runner, {
        userId: admin.id,
        title: 'Unpaid balance after advance',
        message,
        type: 'alert',
      });
    }
  }
}

module.exports = { logActivity, notify, flagLowStock, flagAdvanceBalances };
