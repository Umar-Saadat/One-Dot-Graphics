const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { syncSequences } = require('./services/sequences');
const { migrate } = require('./database/migrate');
const { flagAdvanceBalances } = require('./services/activity');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

async function start() {
  try {
    await migrate();
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  }
  try {
    await syncSequences();
    await flagAdvanceBalances();
  } catch (error) {
    console.warn('Sequence sync skipped:', error.message);
  }
  app.listen(env.port, () => {
    console.log(`One Dot Graphics API listening on http://127.0.0.1:${env.port}`);
  });
}

start();
