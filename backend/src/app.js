const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
require('./routes/index.js');
const register = globalThis.__odgRegister;
if (typeof register !== 'function') {
  throw new Error('API routes did not load.');
}
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1);
if (process.env.VERCEL) {
  app.use((req, res, next) => {
    const url = req.url || '/';
    if (url !== '/api' && !url.startsWith('/api/') && !url.startsWith('/api?')) {
      req.url = `/api${url.startsWith('/') ? url : `/${url}`}`;
    }
    next();
  });
}
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

register(app);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
