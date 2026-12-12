const { Pool, types } = require('pg');
const env = require('./env');

types.setTypeParser(1082, (value) => value);
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

function useSsl(connectionString) {
  if (process.env.DATABASE_SSL === 'false') return undefined;
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  return /localhost|127\.0\.0\.1/i.test(connectionString) ? undefined : { rejectUnauthorized: false };
}

let realPool;

function getPool() {
  if (realPool) return realPool;
  const connectionString = env.databaseUrl;
  realPool = new Pool({
    connectionString,
    max: process.env.VERCEL ? 1 : 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: useSsl(connectionString),
  });
  realPool.on('error', (error) => {
    console.error('Unexpected database error', error);
  });
  return realPool;
}

async function query(text, params) {
  return getPool().query(text, params);
}

const pool = new Proxy({}, {
  get(_target, prop) {
    const real = getPool();
    const value = real[prop];
    return typeof value === 'function' ? value.bind(real) : value;
  },
});

module.exports = { pool, query };
