const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta, wantsCsv, sendCsv, priceTotals, round2 } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity, notify } = require('../services/activity');

const ORDER_STATUSES = ['pending', 'confirmed', 'designing', 'printing', 'finishing', 'ready', 'delivered', 'cancelled'];
const sorts = {
  created_at: 'o.created_at',
  total: 'o.total',
  deadline: 'o.deadline',
  status: 'o.status',
  order_no: 'o.order_no',
};

function mapOrder(row, items) {
  return items ? { ...row, items } : row;
}

async function listOrders(req, res) {
  const page = paging(req.query, sorts, 'o.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(o.order_no ILIKE $${params.length} ESCAPE '\\' OR c.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`o.status = $${params.length}`);
  }
  if (req.query.priority) {
    params.push(req.query.priority);
    where.push(`o.priority = $${params.length}`);
  }
  if (req.query.customerId) {
    params.push(req.query.customerId);
    where.push(`o.customer_id = $${params.length}`);
  }
  if (req.query.from) {
    params.push(req.query.from);
    where.push(`o.created_at::date >= $${params.length}`);
  }
  if (req.query.to) {
    params.push(req.query.to);
    where.push(`o.created_at::date <= $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id ${clause}`, params);
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone,
            (SELECT description FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS service
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     ${limitSql}`,
    params
  );
  if (wantsCsv(req)) {
    return sendCsv(res, 'orders.csv', rows.map((row) => ({
      order: row.order_no,
      customer: row.customer_name,
      service: row.service,
      status: row.status,
      priority: row.priority,
      deadline: row.deadline,
      total: row.total,
      created: row.created_at,
    })));
  }
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getOrder(req, res) {
  const { rows } = await query(
    `SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.company AS customer_company
     FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Order not found.');
  const items = await query(
    `SELECT oi.*, p.name AS product_name FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1 ORDER BY oi.id`,
    [req.params.id]
  );
  const jobs = await query('SELECT id, job_no, title, status, machine, due_date FROM printing_jobs WHERE order_id = $1 ORDER BY id', [req.params.id]);
  const invoice = await query('SELECT id, invoice_no, status, total FROM invoices WHERE order_id = $1 ORDER BY id DESC LIMIT 1', [req.params.id]);
  res.json({ success: true, data: { ...rows[0], items: items.rows, jobs: jobs.rows, invoice: invoice.rows[0] || null } });
}

async function writeItems(client, orderId, items) {
  await client.query('DELETE FROM order_items WHERE order_id = $1', [orderId]);
  for (const item of items) {
    await client.query(
      `INSERT INTO order_items (order_id, product_id, description, quantity, unit_price, total)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [orderId, item.productId, item.description, item.quantity, item.unitPrice, round2(item.quantity * item.unitPrice)]
    );
  }
}

async function createOrder(req, res) {
  if (req.body.status && !ORDER_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown order status.');
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const orderNo = await nextCode(client, 'ORD');
    const { rows } = await client.query(
      `INSERT INTO orders (
         order_no, customer_id, status, priority, deadline, design_instructions,
         subtotal, discount, tax_rate, tax, total, notes, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        orderNo, req.body.customerId, req.body.status || 'pending', req.body.priority || 'normal',
        req.body.deadline, req.body.designInstructions, totals.subtotal, totals.discount, totals.taxRate,
        totals.tax, totals.total, req.body.notes, req.user.id,
      ]
    );
    await writeItems(client, rows[0].id, req.body.items);
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'orders', entityId: rows[0].id, details: `Order ${orderNo} created` });
    await notify(client, { title: 'New Order Received', message: `${orderNo} has been booked.`, type: 'info' });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Order created.', data: mapOrder(rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateOrder(req, res) {
  if (req.body.status && !ORDER_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown order status.');
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE orders SET
         customer_id=$1, status=COALESCE($2, status), priority=$3, deadline=$4, design_instructions=$5,
         subtotal=$6, discount=$7, tax_rate=$8, tax=$9, total=$10, notes=$11
       WHERE id=$12 RETURNING *`,
      [
        req.body.customerId, req.body.status || null, req.body.priority || 'normal', req.body.deadline,
        req.body.designInstructions, totals.subtotal, totals.discount, totals.taxRate, totals.tax,
        totals.total, req.body.notes, req.params.id,
      ]
    );
    if (!rows[0]) throw httpError(404, 'Order not found.');
    await writeItems(client, rows[0].id, req.body.items);
    await logActivity(client, { userId: req.user.id, action: 'update', module: 'orders', entityId: rows[0].id, details: `Order ${rows[0].order_no} updated` });
    await client.query('COMMIT');
    res.json({ success: true, message: 'Order updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateStatus(req, res) {
  if (!ORDER_STATUSES.includes(req.body.status)) throw httpError(400, 'Unknown order status.');
  const { rows } = await query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [req.body.status, req.params.id]);
  if (!rows[0]) throw httpError(404, 'Order not found.');
  await logActivity(pool, { userId: req.user.id, action: 'status', module: 'orders', entityId: rows[0].id, details: `${rows[0].order_no} marked ${req.body.status}` });
  if (req.body.status === 'delivered') {
    await notify(pool, { title: 'Order Completed', message: `${rows[0].order_no} is delivered.`, type: 'success' });
  }
  res.json({ success: true, message: 'Order status updated.', data: rows[0] });
}

async function removeOrder(req, res) {
  const existing = await query('SELECT id, order_no, status FROM orders WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) throw httpError(404, 'Order not found.');
  if (!['pending', 'cancelled'].includes(existing.rows[0].status)) {
    throw httpError(409, 'Only pending or cancelled orders can be deleted.');
  }
  const invoice = await query('SELECT id FROM invoices WHERE order_id = $1', [req.params.id]);
  if (invoice.rows[0]) throw httpError(409, 'This order already has an invoice.');
  await query('DELETE FROM orders WHERE id = $1', [req.params.id]);
  await logActivity(pool, { userId: req.user.id, action: 'delete', module: 'orders', entityId: req.params.id, details: `Order ${existing.rows[0].order_no} deleted` });
  res.json({ success: true, message: 'Order deleted.' });
}

module.exports = { listOrders, getOrder, createOrder, updateOrder, updateStatus, removeOrder };
