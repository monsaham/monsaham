function matchesSymbolRule(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('symbol wajib string tidak kosong');
  }
  if (this.isIndex === true) {
    return;
  }
  if (!/^[A-Z]{4}$/.test(value)) {
    throw new Error('symbol saham harus 4 huruf kapital');
  }
}

module.exports = (sequelize, DataTypes) => {
  const Stock = sequelize.define('Stock', {
    symbol: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        matchesSymbolRule,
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
