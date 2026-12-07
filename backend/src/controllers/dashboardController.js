const { query } = require('../config/db');
const { likeTerm } = require('../utils/helpers');
const { isPrivileged, seesFinance } = require('../utils/access');

function percent(current, previous) {
  const now = Number(current) || 0;
  const before = Number(previous) || 0;
  if (before === 0) return now === 0 ? 0 : 100;
  return Math.round((((now - before) / Math.abs(before)) * 100) * 10) / 10;
}

function ymd(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function resolveWindow(req) {
  const allowed = ['today', '7d', '30d', '90d', '3m', '1y', 'month', 'year', 'last_month'];
  const range = allowed.includes(req.query.range) ? req.query.range : '30d';
  const now = new Date();
  let from;
  let to = ymd(now);
  const custom = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '');
  if (custom) {
    from = req.query.from;
    to = req.query.to;
  } else if (range === 'today') {
    from = to;
  } else if (range === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    from = ymd(start);
  } else if (range === '90d' || range === '3m') {
    const start = new Date(now);
    start.setDate(start.getDate() - 89);
    from = ymd(start);
  } else if (range === 'month') {
    from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  } else if (range === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    from = ymd(start);
    to = ymd(end);
  } else if (range === 'year' || range === '1y') {
    const start = new Date(now);
    start.setDate(start.getDate() - 364);
    from = ymd(start);
  } else {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    from = ymd(start);
  }
  const fromDate = new Date(`${from}T00:00:00`);
  const toDate = new Date(`${to}T00:00:00`);
  const span = Math.max(0, Math.round((toDate - fromDate) / 86400000));
  const bucket = span > 120 ? 'month' : span > 45 ? 'week' : 'day';
  const prevToDate = new Date(fromDate);
  prevToDate.setDate(prevToDate.getDate() - 1);
  const prevFromDate = new Date(prevToDate);
  prevFromDate.setDate(prevFromDate.getDate() - span);
  return {
    range: custom ? 'custom' : range,
    from,
    to,
    prevFrom: ymd(prevFromDate),
    prevTo: ymd(prevToDate),
    bucket,
  };
}

async function salesChart(window) {
  const trunc = window.bucket === 'month' ? 'month' : window.bucket === 'week' ? 'week' : 'day';
  const label = trunc === 'month' ? 'Mon YYYY' : 'Mon DD';
  const { rows } = await query(
    `WITH slots AS (
       SELECT date_trunc('${trunc}', gs)::date AS slot
       FROM generate_series($1::date, $2::date, interval '1 ${trunc}') gs
       GROUP BY 1
     ),
     sales AS (
       SELECT date_trunc('${trunc}', created_at)::date AS slot, SUM(total) AS sales, COUNT(*) AS orders
       FROM orders
       WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2
       GROUP BY 1
     ),
     costs AS (
       SELECT date_trunc('${trunc}', expense_date)::date AS slot, SUM(amount) AS expenses
       FROM expenses
       WHERE expense_date BETWEEN $1 AND $2
       GROUP BY 1
     )
     SELECT to_char(s.slot, '${label}') AS label,
            COALESCE(sales.sales, 0) AS sales,
            COALESCE(sales.orders, 0) AS orders,
            COALESCE(costs.expenses, 0) AS expenses,
            COALESCE(sales.sales, 0) - COALESCE(costs.expenses, 0) AS profit
     FROM slots s
     LEFT JOIN sales ON sales.slot = s.slot
     LEFT JOIN costs ON costs.slot = s.slot
     ORDER BY s.slot`,
    [window.from, window.to]
  );
  return rows;
}

async function staffDashboard(req, res) {
  const employee = await query('SELECT id, name FROM employees WHERE user_id = $1', [req.user.id]);
  const employeeId = employee.rows[0]?.id || 0;
  const [counts, jobs, notifications] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS assigned,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed,
         COUNT(*) FILTER (WHERE status NOT IN ('completed', 'cancelled')) AS pending,
         COUNT(*) FILTER (WHERE due_date = CURRENT_DATE AND status NOT IN ('completed', 'cancelled')) AS due_today,
         COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status NOT IN ('completed', 'cancelled')) AS overdue
       FROM printing_jobs
       WHERE employee_id = $1`,
      [employeeId]
    ),
    query(
      `SELECT j.id, j.job_no, j.title, j.status, j.due_date, c.name AS customer_name, o.order_no
       FROM printing_jobs j
       LEFT JOIN orders o ON o.id = j.order_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE j.employee_id = $1
       ORDER BY j.due_date NULLS LAST, j.created_at DESC
       LIMIT 8`,
      [employeeId]
    ),
    query(
      `SELECT id, title, message, type, is_read, created_at
       FROM notifications
       WHERE user_id IS NULL OR user_id = $1
       ORDER BY created_at DESC LIMIT 6`,
      [req.user.id]
    ),
  ]);
  res.json({
    success: true,
    data: {
      scope: 'staff',
      employee: employee.rows[0] || null,
      stats: {
        assigned: Number(counts.rows[0].assigned),
        completed: Number(counts.rows[0].completed),
        pending: Number(counts.rows[0].pending),
        dueToday: Number(counts.rows[0].due_today),
        overdue: Number(counts.rows[0].overdue),
      },
      jobs: jobs.rows,
      notifications: notifications.rows,
    },
  });
}

async function dashboard(req, res) {
  if (!seesFinance(req.user)) return staffDashboard(req, res);
  const window = resolveWindow(req);
  const [today, yesterday, period, previous, customers, stock, recentOrders, transactions, notifications, alerts, statuses, breakdown, production, recentCustomers, payments, growth, chart] = await Promise.all([
    query(`SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS orders FROM orders WHERE status <> 'cancelled' AND created_at::date = CURRENT_DATE`),
    query(`SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS orders FROM orders WHERE status <> 'cancelled' AND created_at::date = CURRENT_DATE - 1`),
    query(
      `SELECT
         COALESCE((SELECT SUM(total) FROM orders WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2), 0) AS revenue,
         COALESCE((SELECT SUM(amount) FROM expenses WHERE expense_date BETWEEN $1 AND $2), 0) AS expenses,
         (SELECT COUNT(*) FROM orders WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2) AS orders,
         (SELECT COUNT(*) FROM orders WHERE status IN ('pending','confirmed','designing','printing','finishing')) AS pending,
         (SELECT COUNT(*) FROM orders WHERE status IN ('ready','delivered') AND created_at::date BETWEEN $1 AND $2) AS completed`,
      [window.from, window.to]
    ),
    query(
      `SELECT
         COALESCE((SELECT SUM(total) FROM orders WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2), 0) AS revenue,
         COALESCE((SELECT SUM(amount) FROM expenses WHERE expense_date BETWEEN $1 AND $2), 0) AS expenses,
         (SELECT COUNT(*) FROM orders WHERE status <> 'cancelled' AND created_at::date BETWEEN $1 AND $2) AS orders`,
      [window.prevFrom, window.prevTo]
    ),
    query(`SELECT COUNT(*) AS active FROM customers WHERE status = 'active'`),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE quantity <= 0) AS out_of_stock,
         COUNT(*) FILTER (WHERE quantity > 0 AND quantity <= min_quantity) AS low_stock,
         COUNT(*) FILTER (WHERE quantity > min_quantity) AS in_stock,
         COUNT(*) AS total,
         COALESCE(SUM(quantity * purchase_price), 0) AS stock_value
       FROM inventory`
    ),
    query(
      `SELECT o.id, o.order_no, o.status, o.total, o.priority, o.created_at, c.name AS customer_name,
              (SELECT description FROM order_items WHERE order_id = o.id ORDER BY id LIMIT 1) AS service
       FROM orders o JOIN customers c ON c.id = o.customer_id
       ORDER BY o.created_at DESC LIMIT 5`
    ),
    query(
      `SELECT p.id, p.payment_no, p.amount, p.method, p.payment_date, p.created_at, c.name AS customer_name, i.invoice_no
       FROM payments p
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN invoices i ON i.id = p.invoice_id
       WHERE p.payment_date BETWEEN $1 AND $2
       ORDER BY p.created_at DESC LIMIT 6`,
      [window.from, window.to]
    ),
    query(`SELECT id, title, message, type, is_read, created_at FROM notifications ORDER BY created_at DESC LIMIT 6`),
    query(
      `SELECT id, name, sku, quantity, min_quantity, unit,
              CASE WHEN quantity <= 0 THEN 'out' ELSE 'low' END AS stock_status
       FROM inventory WHERE quantity <= min_quantity ORDER BY quantity ASC LIMIT 5`
    ),
    query(
      `SELECT status, COUNT(*)::int AS count
       FROM orders WHERE created_at::date BETWEEN $1 AND $2
       GROUP BY status`,
      [window.from, window.to]
    ),
    query(
      `SELECT COALESCE(cat.name, 'Other') AS name, COALESCE(SUM(oi.total), 0) AS value
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN categories cat ON cat.id = p.category_id
       WHERE o.created_at::date BETWEEN $1 AND $2
       GROUP BY 1 ORDER BY value DESC`,
      [window.from, window.to]
    ),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE status NOT IN ('completed','cancelled')) AS active,
         COUNT(*) FILTER (WHERE status IN ('new','pending','approved')) AS pending,
         COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status NOT IN ('completed','cancelled')) AS overdue,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed
       FROM printing_jobs`
    ),
    query(`SELECT id, name, customer_code, city, created_at FROM customers ORDER BY created_at DESC LIMIT 5`),
    query(
      `SELECT method, COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS amount
       FROM payments WHERE payment_date BETWEEN $1 AND $2 GROUP BY method`,
      [window.from, window.to]
    ),
    query(
      `SELECT to_char(date_trunc('month', created_at), 'Mon YYYY') AS label, COUNT(*)::int AS customers
       FROM customers
       WHERE created_at::date BETWEEN $1 AND $2
       GROUP BY date_trunc('month', created_at)
       ORDER BY date_trunc('month', created_at)`,
      [window.from, window.to]
    ),
    salesChart(window),
  ]);

  const revenue = Number(period.rows[0].revenue);
  const expenses = Number(period.rows[0].expenses);
  const profit = revenue - expenses;
  const prevRevenue = Number(previous.rows[0].revenue);
  const prevExpenses = Number(previous.rows[0].expenses);
  const prevProfit = prevRevenue - prevExpenses;
  const stockRow = stock.rows[0];
  const stockTotal = Number(stockRow.total) || 1;

  res.json({
    success: true,
    data: {
      scope: 'admin',
      range: window.range,
      from: window.from,
      to: window.to,
      formula: 'Net profit = non-cancelled order totals minus recorded expenses for the selected dates. Payments are tracked separately and are not added on top of order revenue.',
      stats: {
        todaySales: Number(today.rows[0].sales),
        todaySalesChange: percent(today.rows[0].sales, yesterday.rows[0].sales),
        monthlyRevenue: revenue,
        monthlyRevenueChange: percent(revenue, prevRevenue),
        totalProfit: profit,
        totalProfitChange: percent(profit, prevProfit),
        totalOrders: Number(period.rows[0].orders),
        totalOrdersChange: percent(period.rows[0].orders, previous.rows[0].orders),
        pendingOrders: Number(period.rows[0].pending),
        completedOrders: Number(period.rows[0].completed),
        activeCustomers: Number(customers.rows[0].active),
        totalExpenses: expenses,
        netProfit: profit,
        stockValue: Number(stockRow.stock_value),
        lowStock: Number(stockRow.low_stock),
        outOfStock: Number(stockRow.out_of_stock),
        activeJobs: Number(production.rows[0].active),
        overdueJobs: Number(production.rows[0].overdue),
      },
      sparklines: {
        sales: chart.map((row) => Number(row.sales)),
        orders: chart.map((row) => Number(row.orders)),
        profit: chart.map((row) => Number(row.profit)),
      },
      salesChart: chart,
      stockStatus: {
        inStock: Math.round((Number(stockRow.in_stock) / stockTotal) * 100),
        lowStock: Math.round((Number(stockRow.low_stock) / stockTotal) * 100),
        outOfStock: Math.round((Number(stockRow.out_of_stock) / stockTotal) * 100),
        counts: {
          inStock: Number(stockRow.in_stock),
          lowStock: Number(stockRow.low_stock),
          outOfStock: Number(stockRow.out_of_stock),
        },
      },
      orderStatus: statuses.rows,
      breakdown: breakdown.rows,
      recentOrders: recentOrders.rows,
      transactions: transactions.rows,
      notifications: notifications.rows,
      stockAlerts: alerts.rows,
      attentionCount: Number(stockRow.low_stock) + Number(stockRow.out_of_stock),
      production: production.rows[0],
      recentCustomers: recentCustomers.rows,
      paymentMethods: payments.rows,
      customerGrowth: growth.rows,
    },
  });
}

async function search(req, res) {
  const term = String(req.query.q || '').trim();
  if (term.length < 1) return res.json({ success: true, data: [] });
  const like = likeTerm(term);
  const { rows } = await query(
    `(SELECT 'customer' AS type, id::text, name AS title, COALESCE(phone, '') AS subtitle FROM customers
      WHERE name ILIKE $1 ESCAPE '\\' OR phone ILIKE $1 ESCAPE '\\' OR customer_code ILIKE $1 ESCAPE '\\' LIMIT 5)
     UNION ALL
     (SELECT 'order', id::text, order_no, status FROM orders WHERE order_no ILIKE $1 ESCAPE '\\' LIMIT 5)
     UNION ALL
     (SELECT 'inventory', id::text, name, sku FROM inventory WHERE name ILIKE $1 ESCAPE '\\' OR sku ILIKE $1 ESCAPE '\\' LIMIT 5)
     UNION ALL
     (SELECT 'invoice', id::text, invoice_no, status FROM invoices WHERE invoice_no ILIKE $1 ESCAPE '\\' LIMIT 5)`,
    [like]
  );
  const finance = seesFinance(req.user);
  const data = rows.filter((row) => {
    if (isPrivileged(req.user)) return true;
    if (row.type === 'invoice') return finance || req.user.permissions.includes('invoices.view');
    if (row.type === 'customer') return req.user.permissions.includes('customers.view');
    if (row.type === 'inventory') return req.user.permissions.includes('inventory.view');
    if (row.type === 'order') return req.user.permissions.includes('orders.view');
    return false;
  });
  res.json({ success: true, data });
}

module.exports = { dashboard, search };
