const app = require('../app');
const { sequelize } = require('../models');

const PORT = process.env.PORT || 3000;

async function start() {
  await sequelize.authenticate();
  app.listen(PORT, () => {
    console.info({ event: 'server.started', port: PORT });
  });
}

start().catch((error) => {
  console.error({ event: 'server.start.failed', name: error.name, message: error.message });
  process.exit(1);
});
