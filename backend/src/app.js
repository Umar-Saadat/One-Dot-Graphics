const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
function loadRegister(exported) {
  if (typeof exported === 'function') return exported;
  if (exported && typeof exported.register === 'function') return exported.register;
  if (exported && typeof exported.default === 'function') return exported.default;
  if (exported && exported.default && typeof exported.default.register === 'function') return exported.default.register;
  const names = exported && typeof exported === 'object' ? Object.getOwnPropertyNames(exported).join(', ') : String(exported);
  throw new Error(`API routes did not load (${names}).`);
}

const register = loadRegister(require('./routes'));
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
