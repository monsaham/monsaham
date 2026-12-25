const { Stock } = require('../../models');

let stockSeq = 0;

function nextSymbol() {
  stockSeq += 1;
  let n = stockSeq;
  let symbol = '';
  for (let i = 0; i < 4; i += 1) {
    symbol = String.fromCharCode(65 + (n % 26)) + symbol;
    n = Math.floor(n / 26);
  }
  return symbol;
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
