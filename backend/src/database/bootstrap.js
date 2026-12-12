const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Client } = require('pg');
const env = require('../config/env');

function sslConfig(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return undefined;
  if (/localhost|127\.0\.0\.1/i.test(connectionString)) return undefined;
  return { rejectUnauthorized: false };
}

async function main() {
  const client = new Client({
    connectionString: env.databaseUrl,
    ssl: sslConfig(env.databaseUrl),
  });
  await client.connect();

  const ready = await client.query(`SELECT to_regclass('public.schema_migrations') AS name`);
  if (!ready.rows[0].name) {
    const schema = fs.readFileSync(path.resolve(__dirname, '../../../database/schema.sql'), 'utf8');
    await client.query(schema);
    console.log('Created the empty database structure.');
  } else {
    console.log('Database structure already exists. Sample records were not loaded.');
  }

  const foundation = fs.readFileSync(path.resolve(__dirname, '../../../database/foundation.sql'), 'utf8');
  await client.query(foundation);
  await client.end();

  const { migrate } = require('./migrate');
  await migrate();

  const { pool } = require('../config/db');
  const users = await pool.query('SELECT COUNT(*)::int AS total FROM users');
  if (users.rows[0].total === 0) {
    const name = (process.env.ADMIN_NAME || '').trim();
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!name || !email || password.length < 8) {
      console.error('The database is empty and has no login yet.');
      console.error('Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (at least 8 characters), then run bootstrap again.');
      await pool.end();
      process.exit(1);
    }
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role_id, phone, status)
       SELECT $1, $2, $3, id, '', 'active'
       FROM roles
       WHERE name = 'admin'`,
      [name, email, hash]
    );
    console.log(`Created the first administrator: ${email}`);
  } else {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (email && password.length >= 8) {
      const hash = await bcrypt.hash(password, 10);
      const updated = await pool.query(
        `UPDATE users SET password_hash = $1, status = 'active' WHERE lower(email) = $2 RETURNING email`,
        [hash, email]
      );
      if (updated.rows[0]) console.log(`Updated the password for ${email}`);
      else console.log(`No account uses ${email}, so the password was not changed.`);
    } else {
      console.log('An account already exists, so no new administrator was created.');
    }
  }

  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM customers) AS customers,
      (SELECT COUNT(*)::int FROM orders) AS orders,
      (SELECT COUNT(*)::int FROM invoices) AS invoices,
      (SELECT COUNT(*)::int FROM users) AS users,
      (SELECT value FROM settings WHERE key = 'demo_mode') AS demo_mode
  `);
  await pool.end();
  console.log('Client database ready:', counts.rows[0]);
}

main().catch((error) => {
  if (error && error.code === 'ENOTFOUND') {
    console.error(`Could not find a database computer named "${error.hostname}".`);
    console.error('The database link is incomplete. Paste the full Supabase Session pooler URI on one line, inside quotes.');
    console.error('The computer name in that link must end with pooler.supabase.com.');
    console.error('Use a database password made of letters and numbers only. Symbols such as @ break the link.');
  } else {
    console.error(error);
  }
  process.exit(1);
});
