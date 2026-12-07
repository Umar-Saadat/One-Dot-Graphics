const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta, wantsCsv, sendCsv } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity } = require('../services/activity');

const sorts = {
  name: 'c.name',
  created_at: 'c.created_at',
  city: 'c.city',
  outstanding: 'outstanding',
};

const balanceSql = `
  COALESCE((SELECT SUM(total) FROM invoices i WHERE i.customer_id = c.id AND i.status <> 'cancelled'), 0)
  - COALESCE((SELECT SUM(amount) FROM payments p WHERE p.customer_id = c.id), 0)
`;

async function listCustomers(req, res) {
  const page = paging(req.query, sorts, 'c.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(c.name ILIKE $${params.length} ESCAPE '\\' OR c.company ILIKE $${params.length} ESCAPE '\\' OR c.phone ILIKE $${params.length} ESCAPE '\\' OR c.customer_code ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`c.status = $${params.length}`);
  }
  if (req.query.city) {
    params.push(req.query.city);
    where.push(`c.city = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM customers c ${clause}`, params);
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT c.*, ${balanceSql} AS outstanding
     FROM customers c
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     ${limitSql}`,
    params
  );
  if (wantsCsv(req)) {
    return sendCsv(res, 'customers.csv', rows.map((row) => ({
      code: row.customer_code,
      name: row.name,
      company: row.company,
      phone: row.phone,
      email: row.email,
      city: row.city,
      status: row.status,
      outstanding: row.outstanding,
    })));
  }
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getCustomer(req, res) {
  const { rows } = await query(`SELECT c.*, ${balanceSql} AS outstanding FROM customers c WHERE c.id = $1`, [req.params.id]);
  if (!rows[0]) throw httpError(404, 'Customer not found.');
  const orders = await query(
    `SELECT o.id, o.order_no, o.status, o.total, o.deadline, o.created_at,
            (SELECT description FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS service
     FROM orders o WHERE o.customer_id = $1 ORDER BY o.created_at DESC`,
    [req.params.id]
  );
  const invoices = await query(
    `SELECT i.id, i.invoice_no, i.status, i.total, i.issue_date, i.due_date,
            COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid
     FROM invoices i WHERE i.customer_id = $1 ORDER BY i.issue_date DESC`,
    [req.params.id]
  );
  res.json({ success: true, data: { ...rows[0], orders: orders.rows, invoices: invoices.rows } });
}

async function createCustomer(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const code = await nextCode(client, 'CUST');
    const { rows } = await client.query(
      `INSERT INTO customers (customer_code, name, company, email, phone, address, city, notes, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [code, req.body.name, req.body.company, req.body.email, req.body.phone, req.body.address, req.body.city, req.body.notes, req.body.status || 'active']
    );
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'customers', entityId: rows[0].id, details: `Customer ${rows[0].name} added` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Customer added.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateCustomer(req, res) {
  const { rows } = await query(
    `UPDATE customers
     SET name=$1, company=$2, email=$3, phone=$4, address=$5, city=$6, notes=$7, status=$8
     WHERE id=$9 RETURNING *`,
    [req.body.name, req.body.company, req.body.email, req.body.phone, req.body.address, req.body.city, req.body.notes, req.body.status || 'active', req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Customer not found.');
  await logActivity(pool, { userId: req.user.id, action: 'update', module: 'customers', entityId: rows[0].id, details: `Customer ${rows[0].name} updated` });
  res.json({ success: true, message: 'Customer updated.', data: rows[0] });
}

async function removeCustomer(req, res) {
  const existing = await query('SELECT id, name FROM customers WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) throw httpError(404, 'Customer not found.');
  const linked = await query(
    `SELECT
       (SELECT COUNT(*) FROM orders WHERE customer_id = $1) +
       (SELECT COUNT(*) FROM invoices WHERE customer_id = $1) +
       (SELECT COUNT(*) FROM quotations WHERE customer_id = $1) AS total`,
    [req.params.id]
  );
  if (Number(linked.rows[0].total) > 0) {
    throw httpError(409, 'This customer has orders or invoices. Mark them inactive instead.');
  }
  await query('DELETE FROM customers WHERE id = $1', [req.params.id]);
  await logActivity(pool, { userId: req.user.id, action: 'delete', module: 'customers', entityId: req.params.id, details: `Customer ${existing.rows[0].name} deleted` });
  res.json({ success: true, message: 'Customer deleted.' });
}

module.exports = { listCustomers, getCustomer, createCustomer, updateCustomer, removeCustomer };
