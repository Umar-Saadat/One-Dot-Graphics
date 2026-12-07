const { pool } = require('../config/db');

const yearlyPrefixes = new Set(['ORD', 'INV', 'PAY', 'QT', 'JOB', 'EXP', 'PUR']);

async function nextCode(client, prefix) {
  const year = new Date().getFullYear();
  const yearly = yearlyPrefixes.has(prefix);
  const { rows } = await client.query(
    `INSERT INTO document_sequences (prefix, year, last_value)
     VALUES ($1, $2, 1)
     ON CONFLICT (prefix) DO UPDATE
       SET last_value = CASE
             WHEN $3::boolean AND document_sequences.year <> EXCLUDED.year THEN 1
             ELSE document_sequences.last_value + 1
           END,
           year = EXCLUDED.year
     RETURNING last_value, year`,
    [prefix, year, yearly]
  );
  const value = String(rows[0].last_value).padStart(4, '0');
  return yearly ? `${prefix}-${rows[0].year}-${value}` : `${prefix}-${value}`;
}

async function syncSequences(runner = pool) {
  const specs = [
    ['ORD', 'orders', 'order_no', true],
    ['INV', 'invoices', 'invoice_no', true],
    ['PAY', 'payments', 'payment_no', true],
    ['QT', 'quotations', 'quote_no', true],
    ['JOB', 'printing_jobs', 'job_no', true],
    ['EXP', 'expenses', 'expense_no', true],
    ['PUR', 'purchases', 'purchase_no', true],
    ['CUST', 'customers', 'customer_code', false],
    ['EMP', 'employees', 'employee_code', false],
  ];
  const year = new Date().getFullYear();
  for (const [prefix, table, column, yearly] of specs) {
    const sql = yearly
      ? `SELECT COALESCE(MAX(split_part(${column}, '-', 3)::int), 0) AS max FROM ${table} WHERE ${column} LIKE $1`
      : `SELECT COALESCE(MAX(NULLIF(split_part(${column}, '-', 2), '')::int), 0) AS max FROM ${table}`;
    const { rows } = await runner.query(sql, yearly ? [`${prefix}-${year}-%`] : []);
    await runner.query(
      `INSERT INTO document_sequences (prefix, year, last_value)
       VALUES ($1, $2, $3)
       ON CONFLICT (prefix) DO UPDATE
         SET year = EXCLUDED.year,
             last_value = GREATEST(document_sequences.last_value, EXCLUDED.last_value)`,
      [prefix, year, Number(rows[0].max) || 0]
    );
  }
}

module.exports = { nextCode, syncSequences };
