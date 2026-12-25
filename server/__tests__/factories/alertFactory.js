const { Alert, User } = require('../../models');
const { createStock } = require('./stockFactory');

let userSeq = 0;

async function createUserForAlert() {
  userSeq += 1;
  return User.create({
    telegramId: 800000000 + userSeq,
    name: `User ${userSeq}`,
    timezone: 'Asia/Jakarta',
  });
}

async function createAlert(overrides = {}) {
  const user = overrides.user || (overrides.UserId ? null : await createUserForAlert());
  const stock = overrides.stock || (overrides.StockId ? null : await createStock());

  const type = overrides.type || 'price_below';
  const defaults = {
    UserId: overrides.UserId || user.id,
    StockId: overrides.StockId || stock.id,
    type,
    targetPrice: type === 'below_avg_30d' ? null : 3000,
    targetPctBps: type === 'pct_drop' || type === 'pct_rise' ? 1000 : null,
    basePrice: 3120,
    basePriceAsOf: new Date('2026-09-23T02:45:00Z'),
    status: 'active',
    source: 'text',
    rawMessage: 'kabarin bbca kalau 3000',
    reactivatedFromId: null,
  };

  const payload = { ...defaults, ...overrides };
  delete payload.user;
  delete payload.stock;

  return Alert.create(payload);
}

module.exports = { createAlert };
