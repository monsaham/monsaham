module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Stocks', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      symbol: { type: Sequelize.STRING, allowNull: false, unique: true },
      name: { type: Sequelize.STRING, allowNull: false },
      isIndex: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      isActive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      lastSyncedAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE "Stocks"
      ADD CONSTRAINT "Stocks_symbol_check"
      CHECK (symbol ~ '^[A-Z]{4}$' OR "isIndex" = true)
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Stocks');
  },
};
