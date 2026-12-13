const serverless = require('serverless-http');
const app = require('./app');

module.exports = serverless(app, {
  binary: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
    'image/*',
  ],
});
