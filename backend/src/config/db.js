const { Pool, types } = require('pg');
const env = require('./env');

types.setTypeParser(1082, (value) => value);
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (error) => {
  console.error('Unexpected database error', error);
});

async function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
