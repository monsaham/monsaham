const app = require('../app');
const { sequelize } = require('../models');
const { sanitizeErrorMessage } = require('../helpers/sanitizeError');

const PORT = process.env.PORT || 3000;

function isPresent(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function validateRequiredEnv() {
  const missing = [];
  const databaseKey = process.env.NODE_ENV === 'test' ? 'DATABASE_URL_TEST' : 'DATABASE_URL';

  if (!isPresent(process.env[databaseKey])) {
    missing.push(databaseKey);
  }
  if (!isPresent(process.env.TELEGRAM_BOT_TOKEN)) {
    missing.push('TELEGRAM_BOT_TOKEN');
  }
  if (!isPresent(process.env.TELEGRAM_WEBHOOK_SECRET)) {
    missing.push('TELEGRAM_WEBHOOK_SECRET');
  }

  if (missing.length > 0) {
    throw new Error(`Missing required env: ${missing.join(', ')}`);
  }
}

async function start() {
  validateRequiredEnv();
  await sequelize.authenticate();
  const server = app.listen(PORT, () => {
    console.info({ event: 'server.started', port: PORT });
  });
  return server;
}

function shutdown(server, signal) {
  console.info({ event: 'server.shutdown', signal });
  server.close(async () => {
    try {
      await sequelize.close();
      process.exit(0);
    } catch (error) {
      console.error({
        event: 'server.shutdown.failed',
        name: error.name,
        message: sanitizeErrorMessage(error.message),
      });
      process.exit(1);
    }
  });
}

if (require.main === module) {
  start()
    .then((server) => {
      process.on('SIGTERM', () => shutdown(server, 'SIGTERM'));
      process.on('SIGINT', () => shutdown(server, 'SIGINT'));
    })
    .catch((error) => {
      console.error({
        event: 'server.start.failed',
        name: error.name,
        message: sanitizeErrorMessage(error.message),
      });
      process.exit(1);
    });
}

module.exports = { start, shutdown, validateRequiredEnv };
