const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

function required(name) {
  const value = process.env[name];
  if (!value) {
    const error = new Error(`Missing environment variable ${name}. Add it in the Vercel project settings, then redeploy.`);
    error.status = 500;
    error.public = true;
    throw error;
  }
  return value;
}

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

module.exports = {
  port: Number(process.env.PORT || 5000),
  get databaseUrl() { return required('DATABASE_URL'); },
  get jwtSecret() { return required('JWT_SECRET'); },
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigin,
  allowedOrigins: clientOrigin.split(',').map((item) => item.trim()).filter(Boolean),
  isProduction: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
};
