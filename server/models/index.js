const fs = require('fs');
const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const envName = process.env.NODE_ENV || 'development';
const config = require('../config/config.js')[envName];

if (!config) {
  throw new Error(`Konfigurasi database tidak ditemukan untuk NODE_ENV=${envName}`);
}
if (!config.url) {
  throw new Error('DATABASE_URL atau DATABASE_URL_TEST belum dikonfigurasi');
}

const sequelize = new Sequelize(config.url, config);

const db = { sequelize, Sequelize };

fs.readdirSync(__dirname)
  .filter((file) => file !== 'index.js' && file.endsWith('.js'))
  .forEach((file) => {
    const model = require(path.join(__dirname, file))(sequelize, DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

module.exports = db;
