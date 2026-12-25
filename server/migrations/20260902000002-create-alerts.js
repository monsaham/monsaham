module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Alerts', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      StockId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Stocks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      type: { type: Sequelize.STRING, allowNull: false },
      targetPrice: { type: Sequelize.INTEGER, allowNull: true },
      targetPctBps: { type: Sequelize.INTEGER, allowNull: true },
      basePrice: { type: Sequelize.INTEGER, allowNull: false },
      basePriceAsOf: { type: Sequelize.DATE, allowNull: false },
      status: { type: Sequelize.STRING, allowNull: false, defaultValue: 'active' },
      triggeredAt: { type: Sequelize.DATE, allowNull: true },
      triggeredPrice: { type: Sequelize.INTEGER, allowNull: true },
      triggeredPriceAsOf: { type: Sequelize.DATE, allowNull: true },
      cancelledAt: { type: Sequelize.DATE, allowNull: true },
      source: { type: Sequelize.STRING, allowNull: false },
      rawMessage: { type: Sequelize.TEXT, allowNull: true },
      reactivatedFromId: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'Alerts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE "Alerts"
      ADD CONSTRAINT "Alerts_type_check"
        CHECK (type IN ('price_below', 'price_above', 'pct_drop', 'pct_rise', 'below_avg_30d')),
      ADD CONSTRAINT "Alerts_status_check"
        CHECK (status IN ('active', 'triggered', 'cancelled')),
      ADD CONSTRAINT "Alerts_source_check"
        CHECK (source IN ('text', 'command', 'callback', 'dashboard')),
      ADD CONSTRAINT "Alerts_basePrice_check"
        CHECK ("basePrice" > 0),
      ADD CONSTRAINT "Alerts_targetPrice_positive_check"
        CHECK ("targetPrice" IS NULL OR "targetPrice" > 0),
      ADD CONSTRAINT "Alerts_targetPrice_required_check"
        CHECK (type = 'below_avg_30d' OR "targetPrice" IS NOT NULL),
      ADD CONSTRAINT "Alerts_targetPctBps_presence_check"
        CHECK ((type IN ('pct_drop', 'pct_rise')) = ("targetPctBps" IS NOT NULL)),
      ADD CONSTRAINT "Alerts_targetPctBps_range_check"
        CHECK ("targetPctBps" IS NULL OR "targetPctBps" BETWEEN 1 AND 9000),
      ADD CONSTRAINT "Alerts_triggeredAt_check"
        CHECK ((status = 'triggered') = ("triggeredAt" IS NOT NULL)),
      ADD CONSTRAINT "Alerts_triggeredPrice_check"
        CHECK (status <> 'triggered' OR "triggeredPrice" IS NOT NULL),
      ADD CONSTRAINT "Alerts_triggeredPrice_positive_check"
        CHECK ("triggeredPrice" IS NULL OR "triggeredPrice" > 0),
      ADD CONSTRAINT "Alerts_cancelledAt_check"
        CHECK ((status = 'cancelled') = ("cancelledAt" IS NOT NULL))
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX "Alerts_status_StockId_active_idx"
      ON "Alerts" (status, "StockId")
      WHERE status = 'active'
    `);

    await queryInterface.addIndex('Alerts', ['UserId', 'status', 'createdAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Alerts');
  },
};
