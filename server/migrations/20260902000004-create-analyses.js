module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Analyses', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      StockId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Stocks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      scope: { type: Sequelize.STRING, allowNull: false },
      tradeDate: { type: Sequelize.DATEONLY, allowNull: false },
      inputHash: { type: Sequelize.STRING, allowNull: false },
      metrics: { type: Sequelize.JSONB, allowNull: false },
      insight: { type: Sequelize.TEXT, allowNull: true },
      tokensUsed: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addConstraint('Analyses', {
      fields: ['StockId', 'scope', 'tradeDate'],
      type: 'unique',
      name: 'Analyses_StockId_scope_tradeDate_key',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE "Analyses"
      ADD CONSTRAINT "Analyses_scope_check"
      CHECK (scope IN ('alert_context')),
      ADD CONSTRAINT "Analyses_tokensUsed_check"
      CHECK ("tokensUsed" >= 0)
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Analyses');
  },
};
