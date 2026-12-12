const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable ${key}. Copy backend/.env.example to backend/.env.`);
  }
}

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

module.exports = {
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin,
  allowedOrigins: clientOrigin.split(',').map((item) => item.trim()).filter(Boolean),
  isProduction: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
};
