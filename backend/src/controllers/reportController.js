const { query } = require('../config/db');
const { httpError } = require('../utils/asyncHandler');
const { wantsCsv, sendCsv } = require('../utils/helpers');
const { seesFinance, canExport, isPrivileged } = require('../utils/access');
const {
  invoicePdf: boundInvoicePdf,
  reportPdf: boundReportPdf,
  reportXlsx: boundReportXlsx,
} = require('../services/exporters');

function keepExporter(name, value) {
  if (typeof value === 'function') return value;
  const stored = globalThis.__odgExporters && globalThis.__odgExporters[name];
  return typeof stored === 'function' ? stored : value;
}

const reportPdf = keepExporter('reportPdf', boundReportPdf);
const reportXlsx = keepExporter('reportXlsx', boundReportXlsx);
globalThis.__odgExporters = {
  invoicePdf: keepExporter('invoicePdf', boundInvoicePdf),
  reportPdf,
  reportXlsx,
};

const FINANCIAL = new Set(['sales', 'expenses', 'profit-loss']);

function dates(req) {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;
  const from = req.query.from || monthStart;
  const to = req.query.to || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw httpError(400, 'Choose a valid date range.');
  }
  return { from, to };
}

async function salesReport(from, to, group) {
  const bucket = group === 'month' ? 'month' : group === 'year' ? 'year' : 'day';
  const label = bucket === 'month' ? 'Mon YYYY' : bucket === 'year' ? 'YYYY' : 'DD Mon';
  const { rows } = await query(
    `WITH slots AS (
       SELECT date_trunc('${bucket}', gs)::date AS slot
       FROM generate_series($1::date, $2::date, interval '1 ${bucket}') gs
       GROUP BY 1
     ),
     sales AS (
       SELECT date_trunc('${bucket}', created_at)::date AS slot, SUM(total) AS revenue, COUNT(*) AS orders
       FROM orders
       WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2
       GROUP BY 1
     ),
     costs AS (
       SELECT date_trunc('${bucket}', expense_date)::date AS slot, SUM(amount) AS expenses
       FROM expenses WHERE expense_date BETWEEN $1 AND $2
       GROUP BY 1
     )
     SELECT to_char(s.slot, '${label}') AS period,
            COALESCE(sales.revenue, 0) AS revenue,
            COALESCE(sales.orders, 0) AS orders,
            COALESCE(costs.expenses, 0) AS expenses,
            COALESCE(sales.revenue, 0) - COALESCE(costs.expenses, 0) AS profit
     FROM slots s
     LEFT JOIN sales ON sales.slot = s.slot
     LEFT JOIN costs ON costs.slot = s.slot
     ORDER BY s.slot`,
    [from, to]
  );
  return rows;
}

async function report(req, res) {
  const { from, to } = dates(req);
  const type = req.params.type;
  const format = String(req.query.format || '');
  if (FINANCIAL.has(type) && !seesFinance(req.user)) {
    throw httpError(403, 'You do not have permission to view financial reports.');
  }
  if ((format === 'csv' || format === 'pdf' || format === 'xlsx' || wantsCsv(req)) && !canExport(req.user)) {
    throw httpError(403, 'You do not have permission to export reports.');
  }
  let rows = [];
  let summary = {};

  if (type === 'sales') {
    rows = await salesReport(from, to, req.query.group || 'day');
    summary = rows.reduce((acc, row) => ({
      revenue: acc.revenue + Number(row.revenue),
      orders: acc.orders + Number(row.orders),
      expenses: acc.expenses + Number(row.expenses),
      profit: acc.profit + Number(row.profit),
    }), { revenue: 0, orders: 0, expenses: 0, profit: 0 });
  } else if (type === 'orders') {
    const result = await query(
      `SELECT o.order_no, c.name AS customer, o.status, o.priority, o.total, o.deadline, o.created_at::date AS created
       FROM orders o JOIN customers c ON c.id = o.customer_id
       WHERE o.created_at::date BETWEEN $1 AND $2
       ORDER BY o.created_at DESC`,
      [from, to]
    );
    rows = result.rows;
    summary = { orders: rows.length, value: rows.reduce((sum, row) => sum + Number(row.total), 0) };
  } else if (type === 'customers') {
    const result = await query(
      `SELECT c.customer_code, c.name, c.city, c.phone,
              (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND o.created_at::date BETWEEN $1 AND $2) AS orders,
              COALESCE((SELECT SUM(total) FROM invoices i WHERE i.customer_id = c.id AND i.issue_date BETWEEN $1 AND $2 AND i.status <> 'cancelled'), 0) AS invoiced,
              COALESCE((SELECT SUM(amount) FROM payments p WHERE p.customer_id = c.id AND p.payment_date BETWEEN $1 AND $2), 0) AS paid
       FROM customers c
       ORDER BY 5 DESC, c.name`,
      [from, to]
    );
    rows = result.rows.map((row) => ({ ...row, outstanding: Number(row.invoiced) - Number(row.paid) }));
    if (!seesFinance(req.user)) {
      rows = rows.map(({ invoiced, paid, outstanding, ...rest }) => rest);
    }
    summary = { customers: rows.length };
  } else if (type === 'inventory') {
    const result = await query(
      `SELECT i.sku, i.name, cat.name AS category, i.quantity, i.unit, i.min_quantity, i.purchase_price,
              round(i.quantity * i.purchase_price, 2) AS stock_value,
              CASE WHEN i.quantity <= 0 THEN 'out' WHEN i.quantity <= i.min_quantity THEN 'low' ELSE 'in' END AS status
       FROM inventory i LEFT JOIN categories cat ON cat.id = i.category_id
       ORDER BY i.name`
    );
    rows = result.rows;
    summary = {
      items: rows.length,
      value: rows.reduce((sum, row) => sum + Number(row.stock_value), 0),
      low: rows.filter((row) => row.status !== 'in').length,
    };
    if (!seesFinance(req.user)) {
      rows = rows.map(({ purchase_price, stock_value, ...rest }) => rest);
      summary = { items: summary.items, low: summary.low };
    }
  } else if (type === 'production') {
    const params = [from, to];
    let staffSql = '';
    if (!isPrivileged(req.user) && !req.user.permissions.includes('jobs.create')) {
      const employee = await query('SELECT id FROM employees WHERE user_id = $1', [req.user.id]);
      params.push(employee.rows[0]?.id || 0);
      staffSql = ` AND j.employee_id = $${params.length}`;
    }
    const result = await query(
      `SELECT j.job_no, j.title, j.status, j.quantity, j.due_date, COALESCE(e.name, 'Unassigned') AS staff, COALESCE(c.name, '') AS customer
       FROM printing_jobs j
       LEFT JOIN employees e ON e.id = j.employee_id
       LEFT JOIN orders o ON o.id = j.order_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE j.created_at::date BETWEEN $1 AND $2${staffSql}
       ORDER BY j.due_date NULLS LAST`,
      params
    );
    rows = result.rows;
    summary = {
      jobs: rows.length,
      open: rows.filter((row) => !['completed', 'cancelled'].includes(row.status)).length,
    };
  } else if (type === 'expenses') {
    const result = await query(
      `SELECT category, COUNT(*) AS entries, SUM(amount) AS amount
       FROM expenses WHERE expense_date BETWEEN $1 AND $2
       GROUP BY category ORDER BY amount DESC`,
      [from, to]
    );
    rows = result.rows;
    summary = { amount: rows.reduce((sum, row) => sum + Number(row.amount), 0) };
  } else if (type === 'profit-loss') {
    rows = await salesReport(from, to, req.query.group || 'month');
    const revenue = rows.reduce((sum, row) => sum + Number(row.revenue), 0);
    const expenses = rows.reduce((sum, row) => sum + Number(row.expenses), 0);
    summary = { revenue, expenses, profit: revenue - expenses };
  } else {
    throw httpError(404, 'Unknown report.');
  }

  const payload = {
    type,
    title: `${type} report`,
    from,
    to,
    summary,
    rows,
    formula: type === 'profit-loss' || type === 'sales'
      ? 'Revenue is the sum of non-cancelled orders. Expenses are recorded expense amounts. Profit is revenue minus expenses. Payments are not added again.'
      : undefined,
  };
  if (format === 'pdf') return reportPdf(res, payload);
  if (format === 'xlsx') return reportXlsx(res, payload);
  if (wantsCsv(req) || format === 'csv') return sendCsv(res, `${type}-report.csv`, rows);
  res.json({ success: true, data: payload });
}

module.exports = { report };
