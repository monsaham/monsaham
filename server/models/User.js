const bcrypt = require('bcryptjs');

const BCRYPT_SALT_ROUNDS = 10;

async function hashPasswordIfChanged(user) {
  if (!user.changed('password') || !user.password) {
    return;
  }
  user.password = await bcrypt.hash(user.password, BCRYPT_SALT_ROUNDS);
}

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    telegramId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      unique: true,
      // node-pg mengembalikan BIGINT sebagai string. Getter ini menjaga
      // tipe tetap konsisten tanpa mengubah kontrak migration.
      get() {
        const value = this.getDataValue('telegramId');
        return value == null ? value : String(value);
      },
    },
    username: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    password: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    trialStartedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    trialEndsAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    timezone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'Asia/Jakarta',
    },
    dailySummaryEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  }, {
    defaultScope: {
      attributes: { exclude: ['password'] },
    },
    hooks: {
      beforeSave: hashPasswordIfChanged,
    },
  });

  return User;
};
