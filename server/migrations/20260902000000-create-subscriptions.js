module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Subscriptions', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'Users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      status: { type: Sequelize.STRING, allowNull: false },
      price: { type: Sequelize.INTEGER, allowNull: false },
      paymentRef: { type: Sequelize.STRING, allowNull: true, unique: true },
      startedAt: { type: Sequelize.DATE, allowNull: true },
      expiresAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE "Subscriptions"
      ADD CONSTRAINT "Subscriptions_status_check"
      CHECK (status IN ('pending_payment', 'active', 'expired', 'cancelled')),
      ADD CONSTRAINT "Subscriptions_price_check"
      CHECK (price >= 0)
    `);

    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX one_active_sub
      ON "Subscriptions" ("UserId")
      WHERE status = 'active'
    `);

    await queryInterface.addIndex('Subscriptions', ['UserId', 'status', 'expiresAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Subscriptions');
  },
};
