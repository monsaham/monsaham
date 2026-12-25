module.exports = (sequelize, DataTypes) => {
  const Stock = sequelize.define('Stock', {
    symbol: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        is: /^[A-Z]{4}$/,
      },
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    isIndex: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    lastSyncedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  });

  Stock.associate = (models) => {
    Stock.hasMany(models.Alert);
    Stock.hasMany(models.PriceDaily);
    Stock.hasMany(models.Analysis);
  };

  return Stock;
};
