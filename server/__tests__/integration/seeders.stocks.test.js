const path = require('path');
const { Stock, sequelize, Sequelize } = require('../../models');

describe('seeder Stocks', () => {
  it('mengisi IHSG dan 5 ticker contoh tanpa data harga pasar', async () => {
    const seeder = require(path.join(__dirname, '../../seeders/20260902000000-seed-stocks.js'));
    await seeder.up(sequelize.getQueryInterface(), Sequelize);

    const rows = await Stock.findAll({ order: [['symbol', 'ASC']] });
    const symbols = rows.map((row) => row.symbol);

    expect(symbols).toEqual(['ANTM', 'BBCA', 'BBRI', 'GOTO', 'IHSG', 'TLKM']);

    const ihsg = rows.find((row) => row.symbol === 'IHSG');
    expect(ihsg.isIndex).toBe(true);
    expect(ihsg.isActive).toBe(true);

    rows.filter((row) => row.symbol !== 'IHSG').forEach((row) => {
      expect(row.isIndex).toBe(false);
      expect(row.isActive).toBe(true);
    });

    const [priceRows] = await sequelize.query('SELECT COUNT(*)::int AS count FROM "PriceDailies"');
    expect(priceRows[0].count).toBe(0);

    await seeder.down(sequelize.getQueryInterface(), Sequelize);
    expect(await Stock.count()).toBe(0);
  });
});
