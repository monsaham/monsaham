const { sequelize } = require('../models');

beforeAll(async () => {
  await sequelize.authenticate();
});

beforeEach(async () => {
  // Lazy-require supaya jest.mock() di file test sempat mengganti telegram/client
  // sebelum router di-cache. webhookRoute mem-mock router tanpa helper reset.
  const router = require('../telegram/router');
  if (typeof router.resetProcessedUpdateIds === 'function') {
    router.resetProcessedUpdateIds();
  }
  await sequelize.query(`
    TRUNCATE "Analyses", "PriceDailies", "Alerts", "Subscriptions", "Stocks", "Users"
    RESTART IDENTITY CASCADE
  `);
});

// Tanpa ini Jest menggantung ("Jest did not exit one second after the test
// run has completed") karena pool pg masih terbuka.
afterAll(async () => {
  await sequelize.close();
});
