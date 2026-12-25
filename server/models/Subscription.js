const STATUSES = ['pending_payment', 'active', 'expired', 'cancelled'];

module.exports = (sequelize, DataTypes) => {
  const Subscription = sequelize.define('Subscription', {
    UserId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [STATUSES] },
    },
    price: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    paymentRef: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  });

  Subscription.associate = (models) => {
    Subscription.belongsTo(models.User);
    models.User.hasMany(Subscription);
  };

  return Subscription;
};
