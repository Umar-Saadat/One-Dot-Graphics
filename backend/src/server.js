const app = require('./app');
const env = require('./config/env');
const { syncSequences } = require('./services/sequences');
const { migrate } = require('./database/migrate');
const { flagAdvanceBalances } = require('./services/activity');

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

if (require.main === module && !process.env.VERCEL) start();

module.exports = app;
