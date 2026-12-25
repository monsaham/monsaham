module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('PriceDailies', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      StockId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Stocks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      tradeDate: { type: Sequelize.DATEONLY, allowNull: false },
      open: { type: Sequelize.INTEGER, allowNull: false },
      high: { type: Sequelize.INTEGER, allowNull: false },
      low: { type: Sequelize.INTEGER, allowNull: false },
      close: { type: Sequelize.INTEGER, allowNull: false },
      volume: { type: Sequelize.BIGINT, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addConstraint('PriceDailies', {
      fields: ['StockId', 'tradeDate'],
      type: 'unique',
      name: 'PriceDailies_StockId_tradeDate_key',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE "PriceDailies"
      ADD CONSTRAINT "PriceDailies_ohlc_check"
      CHECK (
        open >= 0
        AND high >= 0
        AND low >= 0
        AND close > 0
        AND volume >= 0
        AND low <= high
        AND open BETWEEN low AND high
        AND close BETWEEN low AND high
      )
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX "PriceDailies_StockId_tradeDate_idx"
      ON "PriceDailies" ("StockId", "tradeDate" DESC)
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('PriceDailies');
  },
};
