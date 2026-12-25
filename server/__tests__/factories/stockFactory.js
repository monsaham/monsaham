const { Stock } = require('../../models');

let stockSeq = 0;

function nextSymbol() {
  stockSeq += 1;
  const suffix = String(stockSeq).padStart(3, '0');
  return `T${suffix}`;
}

async function createStock(overrides = {}) {
  const symbol = overrides.symbol || nextSymbol();

  return Stock.create({
    symbol,
    name: overrides.name || `Saham ${symbol}`,
    isIndex: false,
    isActive: true,
    lastSyncedAt: null,
    ...overrides,
  });
}

module.exports = { createStock };
