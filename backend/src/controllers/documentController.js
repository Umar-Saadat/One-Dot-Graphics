const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta, priceTotals, round2 } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity, notify, flagAdvanceBalances } = require('../services/activity');

const quoteStatuses = ['draft', 'sent', 'accepted', 'rejected', 'converted', 'expired'];
const invoiceStatuses = ['unpaid', 'partial', 'paid', 'cancelled'];

async function listQuotations(req, res) {
  const page = paging(req.query, { created_at: 'q.created_at', total: 'q.total', quote_no: 'q.quote_no' }, 'q.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(q.quote_no ILIKE $${params.length} ESCAPE '\\' OR c.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`q.status = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM quotations q JOIN customers c ON c.id = q.customer_id ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT q.*, c.name AS customer_name
     FROM quotations q JOIN customers c ON c.id = q.customer_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getQuotation(req, res) {
  const { rows } = await query(
    `SELECT q.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address, c.city AS customer_city
     FROM quotations q JOIN customers c ON c.id = q.customer_id WHERE q.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Quotation not found.');
  const items = await query('SELECT * FROM quotation_items WHERE quotation_id = $1 ORDER BY id', [req.params.id]);
  res.json({ success: true, data: { ...rows[0], items: items.rows } });
}

async function createQuotation(req, res) {
  if (req.body.status && !quoteStatuses.includes(req.body.status)) throw httpError(400, 'Unknown quotation status.');
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const quoteNo = await nextCode(client, 'QT');
    const { rows } = await client.query(
      `INSERT INTO quotations (quote_no, customer_id, status, valid_until, subtotal, discount, tax_rate, tax, total, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [quoteNo, req.body.customerId, req.body.status || 'draft', req.body.validUntil, totals.subtotal, totals.discount, totals.taxRate, totals.tax, totals.total, req.body.notes, req.user.id]
    );
    for (const item of req.body.items) {
      await client.query(
        `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [rows[0].id, item.productId, item.description, item.quantity, item.unitPrice, round2(item.quantity * item.unitPrice)]
      );
    }
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'quotations', entityId: rows[0].id, details: `${quoteNo} created` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Quotation created.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateQuotation(req, res) {
  if (req.body.status && !quoteStatuses.includes(req.body.status)) throw httpError(400, 'Unknown quotation status.');
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE quotations SET customer_id=$1, status=COALESCE($2, status), valid_until=$3,
         subtotal=$4, discount=$5, tax_rate=$6, tax=$7, total=$8, notes=$9
       WHERE id=$10 AND status <> 'converted' RETURNING *`,
      [req.body.customerId, req.body.status || null, req.body.validUntil, totals.subtotal, totals.discount, totals.taxRate, totals.tax, totals.total, req.body.notes, req.params.id]
    );
    if (!rows[0]) throw httpError(409, 'Converted quotations cannot be edited.');
    await client.query('DELETE FROM quotation_items WHERE quotation_id = $1', [req.params.id]);
    for (const item of req.body.items) {
      await client.query(
        `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [rows[0].id, item.productId, item.description, item.quantity, item.unitPrice, round2(item.quantity * item.unitPrice)]
      );
    }
    await client.query('COMMIT');
    res.json({ success: true, message: 'Quotation updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function removeQuotation(req, res) {
  const existing = await query('SELECT id, status, quote_no FROM quotations WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) throw httpError(404, 'Quotation not found.');
  if (existing.rows[0].status === 'converted') throw httpError(409, 'This quotation is already an order.');
  await query('DELETE FROM quotations WHERE id = $1', [req.params.id]);
  res.json({ success: true, message: 'Quotation deleted.' });
}

async function convertQuotation(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const quote = await client.query('SELECT * FROM quotations WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!quote.rows[0]) throw httpError(404, 'Quotation not found.');
    if (quote.rows[0].status === 'converted') throw httpError(409, 'This quotation is already an order.');
    const items = await client.query('SELECT * FROM quotation_items WHERE quotation_id = $1 ORDER BY id', [req.params.id]);
    const orderNo = await nextCode(client, 'ORD');
    const source = quote.rows[0];
    const order = await client.query(
      `INSERT INTO orders (
         order_no, customer_id, quotation_id, status, priority, design_instructions,
         subtotal, discount, tax_rate, tax, total, notes, created_by
       ) VALUES ($1,$2,$3,'confirmed','normal',$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [orderNo, source.customer_id, source.id, source.notes, source.subtotal, source.discount, source.tax_rate, source.tax, source.total, source.notes, req.user.id]
    );
    for (const item of items.rows) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, description, quantity, unit_price, total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [order.rows[0].id, item.product_id, item.description, item.quantity, item.unit_price, item.total]
      );
    }
    await client.query(`UPDATE quotations SET status = 'converted' WHERE id = $1`, [req.params.id]);
    await logActivity(client, { userId: req.user.id, action: 'convert', module: 'quotations', entityId: source.id, details: `${source.quote_no} converted to ${orderNo}` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Quotation converted to an order.', data: order.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listInvoices(req, res) {
  try { await flagAdvanceBalances(); } catch (error) { /* the invoice list still loads if the alert check fails */ }
  const page = paging(req.query, { issue_date: 'i.issue_date', total: 'i.total', created_at: 'i.created_at' }, 'i.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(i.invoice_no ILIKE $${params.length} ESCAPE '\\' OR c.name ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`i.status = $${params.length}`);
  }
  if (req.query.customerId) {
    params.push(req.query.customerId);
    where.push(`i.customer_id = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM invoices i JOIN customers c ON c.id = i.customer_id ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT i.*, c.name AS customer_name, u.name AS created_by_name,
            COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid,
            CASE WHEN i.status = 'partial' AND (
              SELECT MIN(payment_date) FROM payments p WHERE p.invoice_id = i.id
            ) <= CURRENT_DATE - 7 THEN TRUE ELSE FALSE END AS advance_overdue
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN users u ON u.id = i.created_by
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getInvoice(req, res) {
  const { rows } = await query(
    `SELECT i.*, c.name AS customer_name, c.company AS customer_company, c.phone AS customer_phone,
            c.email AS customer_email, c.address AS customer_address, c.city AS customer_city,
            u.name AS created_by_name,
            COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN users u ON u.id = i.created_by
     WHERE i.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Invoice not found.');
  const items = await query('SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id', [req.params.id]);
  const payments = await query(
    `SELECT p.*, u.name AS recorded_by
     FROM payments p LEFT JOIN users u ON u.id = p.created_by
     WHERE p.invoice_id = $1 ORDER BY p.payment_date DESC, p.id DESC`,
    [req.params.id]
  );
  const settings = await query('SELECT key, value FROM settings');
  const company = Object.fromEntries(settings.rows.map((row) => [row.key, row.value]));
  res.json({ success: true, data: { ...rows[0], items: items.rows, payments: payments.rows, company } });
}

async function insertInvoiceItems(client, invoiceId, items) {
  for (const item of items) {
    await client.query(
      `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total) VALUES ($1,$2,$3,$4,$5)`,
      [invoiceId, item.description, item.quantity, item.unitPrice ?? item.unit_price, round2(item.quantity * (item.unitPrice ?? item.unit_price))]
    );
  }
}

async function notifyAdmins(client, { title, message, type = 'info' }) {
  const admins = await client.query(
    `SELECT u.id FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.name IN ('admin', 'super_admin') AND u.status = 'active'`
  );
  for (const admin of admins.rows) {
    await notify(client, { userId: admin.id, title, message, type });
  }
}

async function createInvoice(req, res) {
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const advance = round2(req.body.advanceAmount || 0);
  if (advance - totals.total > 0.009) throw httpError(400, 'Advance cannot be more than the invoice total.');
  const status = advance <= 0 ? 'unpaid' : advance + 0.001 >= totals.total ? 'paid' : 'partial';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const invoiceNo = await nextCode(client, 'INV');
    const { rows } = await client.query(
      `INSERT INTO invoices (invoice_no, customer_id, status, issue_date, due_date, subtotal, discount, tax_rate, tax, total, notes, created_by)
       VALUES ($1,$2,$3, CURRENT_DATE, $4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [invoiceNo, req.body.customerId, status, req.body.dueDate, totals.subtotal, totals.discount, totals.taxRate, totals.tax, totals.total, req.body.notes, req.user.id]
    );
    await insertInvoiceItems(client, rows[0].id, req.body.items);
    if (advance > 0) {
      const paymentNo = await nextCode(client, 'PAY');
      await client.query(
        `INSERT INTO payments (payment_no, customer_id, invoice_id, amount, method, reference, payment_date, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6, CURRENT_DATE, 'Advance received with the invoice', $7)`,
        [paymentNo, req.body.customerId, rows[0].id, advance, req.body.advanceMethod || 'cash', invoiceNo, req.user.id]
      );
    }
    const remaining = round2(totals.total - advance);
    await logActivity(client, {
      userId: req.user.id,
      action: 'create',
      module: 'invoices',
      entityId: rows[0].id,
      details: `${req.user.name} created ${invoiceNo}. Advance ${advance}. Remaining ${remaining}.`,
    });
    if (req.user.role === 'staff') {
      await notifyAdmins(client, {
        title: 'Staff created an invoice',
        message: `${req.user.name} created ${invoiceNo}. Advance PKR ${advance.toLocaleString('en-PK')}. Remaining PKR ${remaining.toLocaleString('en-PK')}.`,
        type: 'info',
      });
    }
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Invoice created.', data: { ...rows[0], paid: advance, remaining } });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function invoiceFromOrder(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const order = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [req.params.orderId]);
    if (!order.rows[0]) throw httpError(404, 'Order not found.');
    const existing = await client.query(`SELECT id FROM invoices WHERE order_id = $1 AND status <> 'cancelled'`, [req.params.orderId]);
    if (existing.rows[0]) throw httpError(409, 'This order already has an invoice.');
    const items = await client.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [req.params.orderId]);
    const invoiceNo = await nextCode(client, 'INV');
    const source = order.rows[0];
    const { rows } = await client.query(
      `INSERT INTO invoices (
         invoice_no, customer_id, order_id, quotation_id, status, issue_date, due_date,
         subtotal, discount, tax_rate, tax, total, notes, created_by
       ) VALUES ($1,$2,$3,$4,'unpaid', CURRENT_DATE, CURRENT_DATE + 7, $5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [invoiceNo, source.customer_id, source.id, source.quotation_id, source.subtotal, source.discount, source.tax_rate, source.tax, source.total, source.notes, req.user.id]
    );
    for (const item of items.rows) {
      await client.query(
        `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total) VALUES ($1,$2,$3,$4,$5)`,
        [rows[0].id, item.description, item.quantity, item.unit_price, item.total]
      );
    }
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'invoices', entityId: rows[0].id, details: `${invoiceNo} raised from ${source.order_no}` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Invoice created from the order.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateInvoice(req, res) {
  if (req.body.status && !invoiceStatuses.includes(req.body.status)) throw httpError(400, 'Unknown invoice status.');
  const totals = priceTotals(req.body.items, req.body.discount, req.body.taxRate);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const paid = await client.query('SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id = $1', [req.params.id]);
    if (Number(paid.rows[0].paid) > totals.total) throw httpError(400, 'The new total is lower than payments already received.');
    let status = req.body.status || null;
    if (!status) {
      const amount = Number(paid.rows[0].paid);
      status = amount <= 0 ? 'unpaid' : amount + 0.001 >= totals.total ? 'paid' : 'partial';
    }
    const { rows } = await client.query(
      `UPDATE invoices SET customer_id=$1, due_date=$2, subtotal=$3, discount=$4, tax_rate=$5, tax=$6, total=$7, notes=$8, status=$9
       WHERE id=$10 RETURNING *`,
      [req.body.customerId, req.body.dueDate, totals.subtotal, totals.discount, totals.taxRate, totals.tax, totals.total, req.body.notes, status, req.params.id]
    );
    if (!rows[0]) throw httpError(404, 'Invoice not found.');
    await client.query('DELETE FROM invoice_items WHERE invoice_id = $1', [req.params.id]);
    await insertInvoiceItems(client, rows[0].id, req.body.items);
    await client.query('COMMIT');
    res.json({ success: true, message: 'Invoice updated.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function invoicePdf(req, res) {
  const { rows } = await query(
    `SELECT i.*, c.name AS customer_name, c.company AS customer_company, c.phone AS customer_phone,
            c.email AS customer_email, c.address AS customer_address, c.city AS customer_city,
            u.name AS created_by_name,
            COALESCE((SELECT SUM(amount) FROM payments p WHERE p.invoice_id = i.id), 0) AS paid
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN users u ON u.id = i.created_by
     WHERE i.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Invoice not found.');
  const items = await query('SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY id', [req.params.id]);
  const settings = await query('SELECT key, value FROM settings');
  const company = Object.fromEntries(settings.rows.map((row) => [row.key, row.value]));
  require('../services/exporters');
  const renderInvoicePdf = globalThis.__odgExporters && globalThis.__odgExporters.invoicePdf;
  if (typeof renderInvoicePdf !== 'function') {
    const error = new Error('The PDF could not be created.');
    error.status = 500;
    error.public = true;
    throw error;
  }
  return renderInvoicePdf(res, { ...rows[0], items: items.rows, company });
}

async function removeInvoice(req, res) {
  const payments = await query('SELECT COUNT(*) FROM payments WHERE invoice_id = $1', [req.params.id]);
  if (Number(payments.rows[0].count) > 0) throw httpError(409, 'Remove the payments before deleting this invoice.');
  const result = await query('DELETE FROM invoices WHERE id = $1 RETURNING invoice_no', [req.params.id]);
  if (!result.rows[0]) throw httpError(404, 'Invoice not found.');
  res.json({ success: true, message: 'Invoice deleted.' });
}

const documentsApi = {
  listQuotations, getQuotation, createQuotation, updateQuotation, removeQuotation, convertQuotation,
  listInvoices, getInvoice, invoicePdf, createInvoice, invoiceFromOrder, updateInvoice, removeInvoice,
};
globalThis.__odgApi = Object.assign(globalThis.__odgApi || {}, { documents: documentsApi });
module.exports = documentsApi;
