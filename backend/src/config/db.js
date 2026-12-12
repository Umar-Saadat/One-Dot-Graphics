const { Pool, types } = require('pg');
const env = require('./env');

types.setTypeParser(1082, (value) => value);
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

function useSsl(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return undefined;
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  return /localhost|127\.0\.0\.1/i.test(connectionString) ? undefined : { rejectUnauthorized: false };
}

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: process.env.VERCEL ? 1 : 10,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  ssl: useSsl(env.databaseUrl),
});

pool.on('error', (error) => {
  console.error('Unexpected database error', error);
});

async function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
