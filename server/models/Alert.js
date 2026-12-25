const TYPES = ['price_below', 'price_above', 'pct_drop', 'pct_rise', 'below_avg_30d'];
const STATUSES = ['active', 'triggered', 'cancelled'];
const SOURCES = ['text', 'command', 'callback', 'dashboard'];

module.exports = (sequelize, DataTypes) => {
  const Alert = sequelize.define('Alert', {
    UserId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    StockId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [TYPES] },
    },
    targetPrice: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    targetPctBps: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    basePrice: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    basePriceAsOf: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'active',
      validate: { isIn: [STATUSES] },
    },
    triggeredAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    triggeredPrice: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    triggeredPriceAsOf: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancelledAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    source: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [SOURCES] },
    },
    rawMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reactivatedFromId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  });

  Alert.associate = (models) => {
    Alert.belongsTo(models.User);
    models.User.hasMany(Alert);
    Alert.belongsTo(models.Stock);
    Alert.belongsTo(models.Alert, { as: 'reactivatedFrom', foreignKey: 'reactivatedFromId' });
    Alert.hasMany(models.Alert, { as: 'reactivations', foreignKey: 'reactivatedFromId' });
  };

  return Alert;
};
