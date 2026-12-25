const { sequelize } = require('../models');

beforeAll(async () => {
  await sequelize.authenticate();
});

beforeEach(async () => {
  await sequelize.query('TRUNCATE "Users" RESTART IDENTITY CASCADE');
});

// Tanpa ini Jest menggantung ("Jest did not exit one second after the test
// run has completed") karena pool pg masih terbuka.
afterAll(async () => {
  await sequelize.close();
});
