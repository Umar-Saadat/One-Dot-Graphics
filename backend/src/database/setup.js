const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Client } = require('pg');
const env = require('../config/env');

function quoteIdent(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error('Unexpected database name.');
  return `"${name}"`;
}

async function main() {
  const host = new URL(env.databaseUrl).hostname;
  if (/supabase\.(co|com)$/i.test(host) || host.includes('pooler.supabase')) {
    console.error('Refused. setup-db deletes a whole database and loads sample records. For Supabase run: npm run bootstrap');
    process.exit(1);
  }
  const url = new URL(env.databaseUrl);
  const dbName = url.pathname.replace(/^\//, '');
  const adminUrl = new URL(env.databaseUrl);
  adminUrl.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  await admin.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
    [dbName]
  );
  await admin.query(`DROP DATABASE IF EXISTS ${quoteIdent(dbName)}`);
  await admin.query(`CREATE DATABASE ${quoteIdent(dbName)}`);
  await admin.end();

  const client = new Client({ connectionString: env.databaseUrl });
  await client.connect();
  const schema = fs.readFileSync(path.resolve(__dirname, '../../../database/schema.sql'), 'utf8');
  const seed = fs.readFileSync(path.resolve(__dirname, '../../../database/seed.sql'), 'utf8');
  await client.query(schema);
  await client.query(seed);

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);
  await client.query(
    `INSERT INTO users (name, email, password_hash, role_id, phone, status) VALUES
      ('Muhammad Hasnain', 'admin@onedotgraphics.com', $1, (SELECT id FROM roles WHERE name = 'admin'), '0300-1002001', 'active'),
      ('Ayesha Noor', 'staff@onedotgraphics.com', $2, (SELECT id FROM roles WHERE name = 'staff'), '0301-2003002', 'active')`,
    [adminHash, staffHash]
  );
  await client.query(
    `UPDATE employees e SET user_id = u.id FROM users u WHERE lower(e.email) = lower(u.email)`
  );

  const { pool } = require('../config/db');
  const { syncSequences } = require('../services/sequences');
  await syncSequences(client);
  const { migrate } = require('./migrate');
  await migrate();
  const counts = await client.query(`
    SELECT
      (SELECT COUNT(*) FROM customers) AS customers,
      (SELECT COUNT(*) FROM orders) AS orders,
      (SELECT COUNT(*) FROM inventory) AS inventory,
      (SELECT COUNT(*) FROM invoices) AS invoices,
      (SELECT COUNT(*) FROM users) AS users
  `);
  await client.end();
  await pool.end();
  console.log('Database ready:', counts.rows[0]);
  console.log('Demo accounts are listed in the development README. They are not shown in the app.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
