const { query, pool } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { paging, likeTerm, meta, wantsCsv, sendCsv } = require('../utils/helpers');
const { nextCode } = require('../services/sequences');
const { logActivity, notify } = require('../services/activity');
const { isPrivileged } = require('../utils/access');

function seesSalary(user) {
  return isPrivileged(user) || user.permissions.includes('employees.view');
}

async function refreshInvoice(client, invoiceId) {
  if (!invoiceId) return;
  const invoice = await client.query('SELECT total, status FROM invoices WHERE id = $1 FOR UPDATE', [invoiceId]);
  if (!invoice.rows[0] || invoice.rows[0].status === 'cancelled') return;
  const paid = await client.query('SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id = $1', [invoiceId]);
  const amount = Number(paid.rows[0].paid);
  const total = Number(invoice.rows[0].total);
  const status = amount <= 0 ? 'unpaid' : amount + 0.001 >= total ? 'paid' : 'partial';
  await client.query('UPDATE invoices SET status = $1 WHERE id = $2', [status, invoiceId]);
}

async function listPayments(req, res) {
  const page = paging(req.query, { payment_date: 'p.payment_date', amount: 'p.amount', created_at: 'p.created_at' }, 'p.created_at');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(p.payment_no ILIKE $${params.length} ESCAPE '\\' OR c.name ILIKE $${params.length} ESCAPE '\\' OR p.reference ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.method) {
    params.push(req.query.method);
    where.push(`p.method = $${params.length}`);
  }
  if (req.query.from) {
    params.push(req.query.from);
    where.push(`p.payment_date >= $${params.length}`);
  }
  if (req.query.to) {
    params.push(req.query.to);
    where.push(`p.payment_date <= $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM payments p JOIN customers c ON c.id = p.customer_id ${clause}`, params);
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT p.*, c.name AS customer_name, i.invoice_no
     FROM payments p
     JOIN customers c ON c.id = p.customer_id
     LEFT JOIN invoices i ON i.id = p.invoice_id
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     ${limitSql}`,
    params
  );
  if (wantsCsv(req)) {
    return sendCsv(res, 'payments.csv', rows.map((row) => ({
      payment: row.payment_no, customer: row.customer_name, invoice: row.invoice_no,
      amount: row.amount, method: row.method, date: row.payment_date, reference: row.reference,
    })));
  }
  res.json({ success: true, data: rows, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function createPayment(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (req.body.invoiceId) {
      const invoice = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [req.body.invoiceId]);
      if (!invoice.rows[0]) throw httpError(404, 'Invoice not found.');
      if (invoice.rows[0].customer_id !== req.body.customerId) throw httpError(400, 'This invoice belongs to a different customer.');
      if (invoice.rows[0].status === 'cancelled') throw httpError(400, 'This invoice is cancelled.');
      const paid = await client.query('SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id = $1', [req.body.invoiceId]);
      const outstanding = Number(invoice.rows[0].total) - Number(paid.rows[0].paid);
      if (req.body.amount - outstanding > 0.009) throw httpError(400, 'Amount is higher than the outstanding balance.');
    }
    const paymentNo = await nextCode(client, 'PAY');
    const { rows } = await client.query(
      `INSERT INTO payments (payment_no, customer_id, invoice_id, amount, method, reference, payment_date, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6, COALESCE($7, CURRENT_DATE), $8, $9) RETURNING *`,
      [paymentNo, req.body.customerId, req.body.invoiceId, req.body.amount, req.body.method, req.body.reference, req.body.paymentDate, req.body.notes, req.user.id]
    );
    await refreshInvoice(client, req.body.invoiceId);
    const invoiceNo = req.body.invoiceId
      ? (await client.query('SELECT invoice_no FROM invoices WHERE id = $1', [req.body.invoiceId])).rows[0]?.invoice_no
      : '';
    await notify(client, {
      title: 'Payment Received',
      message: `${req.user.name} recorded ${paymentNo}${invoiceNo ? ` on ${invoiceNo}` : ''} for PKR ${Number(req.body.amount).toLocaleString('en-PK')}.`,
      type: 'success',
    });
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'payments', entityId: rows[0].id, details: `${req.user.name} recorded ${paymentNo}${invoiceNo ? ` on ${invoiceNo}` : ''}` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Payment recorded.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function removePayment(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!existing.rows[0]) throw httpError(404, 'Payment not found.');
    await client.query('DELETE FROM payments WHERE id = $1', [req.params.id]);
    await refreshInvoice(client, existing.rows[0].invoice_id);
    await logActivity(client, { userId: req.user.id, action: 'delete', module: 'payments', entityId: req.params.id, details: `${existing.rows[0].payment_no} removed` });
    await client.query('COMMIT');
    res.json({ success: true, message: 'Payment deleted.' });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listExpenses(req, res) {
  const page = paging(req.query, { expense_date: 'e.expense_date', amount: 'e.amount', created_at: 'e.created_at' }, 'e.expense_date');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(e.description ILIKE $${params.length} ESCAPE '\\' OR e.vendor ILIKE $${params.length} ESCAPE '\\' OR e.category ILIKE $${params.length} ESCAPE '\\' OR e.expense_no ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.category) {
    params.push(req.query.category);
    where.push(`e.category = $${params.length}`);
  }
  if (req.query.from) {
    params.push(req.query.from);
    where.push(`e.expense_date >= $${params.length}`);
  }
  if (req.query.to) {
    params.push(req.query.to);
    where.push(`e.expense_date <= $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*), COALESCE(SUM(amount),0) AS amount FROM expenses e ${clause}`, params);
  const limitSql = wantsCsv(req) ? '' : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  if (!wantsCsv(req)) params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT e.* FROM expenses e ${clause} ORDER BY ${page.sort} ${page.direction} ${limitSql}`,
    params
  );
  if (wantsCsv(req)) {
    return sendCsv(res, 'expenses.csv', rows.map((row) => ({
      expense: row.expense_no, category: row.category, description: row.description,
      amount: row.amount, method: row.method, date: row.expense_date, vendor: row.vendor,
    })));
  }
  res.json({
    success: true,
    data: rows,
    meta: { ...meta(page.page, page.limit, total.rows[0].count), amount: Number(total.rows[0].amount) },
  });
}

async function createExpense(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const expenseNo = await nextCode(client, 'EXP');
    const { rows } = await client.query(
      `INSERT INTO expenses (expense_no, category, description, amount, method, expense_date, vendor, notes, created_by)
       VALUES ($1,$2,$3,$4,$5, COALESCE($6, CURRENT_DATE), $7, $8, $9) RETURNING *`,
      [expenseNo, req.body.category, req.body.description, req.body.amount, req.body.method, req.body.expenseDate, req.body.vendor, req.body.notes, req.user.id]
    );
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'expenses', entityId: rows[0].id, details: `${expenseNo} recorded` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Expense recorded.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateExpense(req, res) {
  const { rows } = await query(
    `UPDATE expenses SET category=$1, description=$2, amount=$3, method=$4, expense_date=COALESCE($5, expense_date), vendor=$6, notes=$7
     WHERE id=$8 RETURNING *`,
    [req.body.category, req.body.description, req.body.amount, req.body.method, req.body.expenseDate, req.body.vendor, req.body.notes, req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Expense not found.');
  res.json({ success: true, message: 'Expense updated.', data: rows[0] });
}

async function removeExpense(req, res) {
  const result = await query('DELETE FROM expenses WHERE id = $1 RETURNING id', [req.params.id]);
  if (!result.rows[0]) throw httpError(404, 'Expense not found.');
  res.json({ success: true, message: 'Expense deleted.' });
}

async function listEmployees(req, res) {
  const page = paging(req.query, { name: 'e.name', created_at: 'e.created_at', department: 'e.department' }, 'e.name');
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(likeTerm(req.query.search));
    where.push(`(e.name ILIKE $${params.length} ESCAPE '\\' OR e.department ILIKE $${params.length} ESCAPE '\\' OR e.designation ILIKE $${params.length} ESCAPE '\\' OR e.employee_code ILIKE $${params.length} ESCAPE '\\')`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`e.status = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*) FROM employees e ${clause}`, params);
  params.push(page.limit, page.offset);
  const { rows } = await query(
    `SELECT e.*,
            (SELECT COUNT(*) FROM printing_jobs j WHERE j.employee_id = e.id) AS job_count
     FROM employees e
     ${clause}
     ORDER BY ${page.sort} ${page.direction}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const visible = seesSalary(req.user) ? rows : rows.map(({ salary, ...row }) => row);
  res.json({ success: true, data: visible, meta: meta(page.page, page.limit, total.rows[0].count) });
}

async function getEmployee(req, res) {
  const { rows } = await query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw httpError(404, 'Employee not found.');
  const employee = seesSalary(req.user) ? rows[0] : (({ salary, ...rest }) => rest)(rows[0]);
  const jobs = await query(
    `SELECT j.id, j.job_no, j.title, j.status, j.due_date, o.order_no
     FROM printing_jobs j LEFT JOIN orders o ON o.id = j.order_id
     WHERE j.employee_id = $1 ORDER BY j.created_at DESC`,
    [req.params.id]
  );
  res.json({ success: true, data: { ...employee, jobs: jobs.rows } });
}

async function createEmployee(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const code = await nextCode(client, 'EMP');
    const { rows } = await client.query(
      `INSERT INTO employees (employee_code, name, email, phone, department, designation, salary, hire_date, status, address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [code, req.body.name, req.body.email, req.body.phone, req.body.department, req.body.designation, req.body.salary, req.body.hireDate, req.body.status || 'active', req.body.address]
    );
    await logActivity(client, { userId: req.user.id, action: 'create', module: 'employees', entityId: rows[0].id, details: `${rows[0].name} added` });
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: 'Employee added.', data: rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateEmployee(req, res) {
  const { rows } = await query(
    `UPDATE employees SET name=$1, email=$2, phone=$3, department=$4, designation=$5, salary=$6, hire_date=$7, status=$8, address=$9
     WHERE id=$10 RETURNING *`,
    [req.body.name, req.body.email, req.body.phone, req.body.department, req.body.designation, req.body.salary, req.body.hireDate, req.body.status || 'active', req.body.address, req.params.id]
  );
  if (!rows[0]) throw httpError(404, 'Employee not found.');
  res.json({ success: true, message: 'Employee updated.', data: rows[0] });
}

async function removeEmployee(req, res) {
  const jobs = await query(`SELECT COUNT(*) FROM printing_jobs WHERE employee_id = $1 AND status NOT IN ('completed','cancelled')`, [req.params.id]);
  if (Number(jobs.rows[0].count) > 0) throw httpError(409, 'Reassign open jobs before deleting this employee.');
  const result = await query('DELETE FROM employees WHERE id = $1 RETURNING name', [req.params.id]);
  if (!result.rows[0]) throw httpError(404, 'Employee not found.');
  res.json({ success: true, message: 'Employee deleted.' });
}

module.exports = {
  listPayments, createPayment, removePayment,
  listExpenses, createExpense, updateExpense, removeExpense,
  listEmployees, getEmployee, createEmployee, updateEmployee, removeEmployee,
};
