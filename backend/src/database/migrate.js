const bcrypt = require('bcrypt');
const { pool } = require('../config/db');

const DEMO_TABLES = [
  'customers', 'employees', 'categories', 'suppliers', 'products', 'inventory',
  'purchases', 'orders', 'quotations', 'invoices', 'payments', 'expenses',
  'printing_jobs', 'notifications', 'activity_logs', 'inventory_transactions',
];

const JOB_STATUSES = [
  'new', 'pending', 'approved', 'in_production', 'quality_check',
  'finishing', 'ready', 'completed', 'cancelled',
];

function quoteIdent(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error('Unexpected identifier.');
  return `"${name}"`;
}

async function applyUpgrade(client) {
  const existing = await client.query(`SELECT 1 FROM schema_migrations WHERE version = '002_upgrade'`);
  if (existing.rows[0]) return false;

  await client.query('BEGIN');
  const checks = await client.query(
    `SELECT con.conname
     FROM pg_constraint con
     JOIN pg_class rel ON rel.oid = con.conrelid
     WHERE rel.relname = 'printing_jobs' AND con.contype = 'c'
       AND pg_get_constraintdef(con.oid) ILIKE '%status%'`
  );
  for (const row of checks.rows) {
    await client.query(`ALTER TABLE printing_jobs DROP CONSTRAINT ${quoteIdent(row.conname)}`);
  }
  await client.query(`
    UPDATE printing_jobs SET status = CASE status
      WHEN 'queued' THEN 'new'
      WHEN 'assigned' THEN 'approved'
      WHEN 'printing' THEN 'in_production'
      WHEN 'on_hold' THEN 'pending'
      ELSE status
    END
  `);
  await client.query(`
    ALTER TABLE printing_jobs
      ALTER COLUMN status SET DEFAULT 'new',
      ADD CONSTRAINT printing_jobs_status_check CHECK (status IN (${JOB_STATUSES.map((status) => `'${status}'`).join(', ')}))
  `);
  await client.query(`
    CREATE TABLE IF NOT EXISTS job_events (
      id SERIAL PRIMARY KEY,
      job_id INTEGER NOT NULL REFERENCES printing_jobs(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_job_events_job ON job_events (job_id, created_at DESC)`);

  await client.query(`
    CREATE OR REPLACE FUNCTION odg_mark_demo()
    RETURNS TRIGGER AS $$
    BEGIN
      IF current_setting('odg.seeding', true) = '1' THEN
        NEW.is_demo := TRUE;
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `);

  for (const table of DEMO_TABLES) {
    await client.query(`ALTER TABLE ${quoteIdent(table)} ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE`);
    await client.query(`UPDATE ${quoteIdent(table)} SET is_demo = TRUE`);
    await client.query(`DROP TRIGGER IF EXISTS ${quoteIdent(`${table}_demo`)} ON ${quoteIdent(table)}`);
    await client.query(`
      CREATE TRIGGER ${quoteIdent(`${table}_demo`)}
      BEFORE INSERT ON ${quoteIdent(table)}
      FOR EACH ROW EXECUTE FUNCTION odg_mark_demo()
    `);
  }

  await client.query(`
    INSERT INTO settings (key, value) VALUES ('demo_mode', 'true')
    ON CONFLICT (key) DO NOTHING
  `);
  await client.query(`
    UPDATE settings SET value = 'PKR'
    WHERE key = 'currency' AND value IN ('Rs.', 'Rs', 'PKR.')
  `);
  await client.query(`
    INSERT INTO roles (name, label, description)
    VALUES ('super_admin', 'Super Admin', 'Owner access for the whole press')
    ON CONFLICT (name) DO NOTHING
  `);
  await client.query(`
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id
    FROM roles r
    CROSS JOIN permissions p
    WHERE r.name = 'super_admin'
    ON CONFLICT DO NOTHING
  `);

  const passwordHash = await bcrypt.hash('Super@123', 10);
  await client.query(
    `INSERT INTO users (name, email, password_hash, role_id, phone, status)
     SELECT 'Demo Owner', 'superadmin@onedotgraphics.com', $1, r.id, '0300-5550100', 'active'
     FROM roles r
     WHERE r.name = 'super_admin'
       AND NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = 'superadmin@onedotgraphics.com')`,
    [passwordHash]
  );

  await client.query(`INSERT INTO schema_migrations (version) VALUES ('002_upgrade')`);
  await client.query('COMMIT');
  return true;
}

async function applyStaffInvoices(client) {
  const existing = await client.query(`SELECT 1 FROM schema_migrations WHERE version = '003_staff_invoices'`);
  if (existing.rows[0]) return false;
  await client.query('BEGIN');
  await client.query(`
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.id, p.id
    FROM roles r
    JOIN permissions p ON p.code IN ('invoices.view', 'invoices.create', 'payments.create')
    WHERE r.name = 'staff'
    ON CONFLICT DO NOTHING
  `);
  await client.query(`INSERT INTO schema_migrations (version) VALUES ('003_staff_invoices')`);
  await client.query('COMMIT');
  return true;
}

async function migrate() {
  const client = await pool.connect();
  try {
    const applied = await applyUpgrade(client);
    if (applied) console.log('Applied database migration 002_upgrade.');
    const staffInvoices = await applyStaffInvoices(client);
    if (staffInvoices) console.log('Applied database migration 003_staff_invoices.');
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (rollbackError) { /* already closed */ }
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { migrate, DEMO_TABLES };
