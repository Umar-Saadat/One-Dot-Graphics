const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../config/env');

async function main() {
  if (!process.argv.includes('--confirm')) {
    console.error('Refused. Re-run with --confirm. This removes only rows flagged is_demo.');
    process.exit(1);
  }
  const client = new Client({ connectionString: env.databaseUrl });
  await client.connect();
  const mode = await client.query(`SELECT value FROM settings WHERE key = 'demo_mode'`);
  if (mode.rows[0]?.value !== 'true') {
    console.error('Refused. demo_mode is not true, so live books are left untouched.');
    await client.end();
    process.exit(1);
  }

  const seed = fs.readFileSync(path.resolve(__dirname, '../../../database/seed.sql'), 'utf8');
  const business = seed
    .slice(seed.indexOf('INSERT INTO categories'))
    .replace(/INSERT INTO settings \(key, value\) VALUES[\s\S]*?;\s*/, '');

  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL odg.seeding = '1'`);
    await client.query(`DELETE FROM payments WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM printing_jobs WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM invoices WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM orders WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM quotations WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM purchases WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM inventory_transactions WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM inventory WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM products WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM expenses WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM notifications WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM activity_logs WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM customers WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM employees WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM categories WHERE is_demo = TRUE`);
    await client.query(`DELETE FROM suppliers WHERE is_demo = TRUE`);
    await client.query(business);
    await client.query(
      `UPDATE employees e SET user_id = u.id
       FROM users u
       WHERE lower(e.email) = lower(u.email) AND e.user_id IS NULL`
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Demo reset rolled back. Live rows that still reference demo records were not changed.');
    throw error;
  }

  const { pool } = require('../config/db');
  const { syncSequences } = require('../services/sequences');
  await syncSequences();
  await pool.end();
  await client.end();
  console.log('Demo records were replaced. Accounts and any row with is_demo = false were kept.');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
