module.exports = (sequelize, DataTypes) => {
  const Analysis = sequelize.define('Analysis', {
    StockId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    scope: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [['alert_context']] },
    },
    tradeDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    inputHash: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    metrics: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
    insight: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tokensUsed: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  });

  Analysis.associate = (models) => {
    Analysis.belongsTo(models.Stock);
  };

  return Analysis;
};
