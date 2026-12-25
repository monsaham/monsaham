module.exports = (sequelize, DataTypes) => {
  const PriceDaily = sequelize.define('PriceDaily', {
    StockId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    tradeDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    open: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    high: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    low: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    close: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    volume: {
      type: DataTypes.BIGINT,
      allowNull: false,
      // node-pg mengembalikan BIGINT sebagai string, sama seperti Users.telegramId.
      get() {
        const value = this.getDataValue('volume');
        return value == null ? value : String(value);
      },
    },
  });

  PriceDaily.associate = (models) => {
    PriceDaily.belongsTo(models.Stock);
  };

  return PriceDaily;
};
