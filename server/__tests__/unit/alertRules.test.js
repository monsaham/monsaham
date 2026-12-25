const AlertRules = require('../../market/alertRules');

function quote(lastPrice) {
  return { lastPrice };
}

describe('alertRules.isHit', () => {
  describe('price_below', () => {
    it.each([
      [2990, 3000, true],
      [3000, 3000, true],
      [3010, 3000, false],
    ])('harga %i vs target %i → %s (ARCHITECTURE.md §7: <=)', (lastPrice, targetPrice, expected) => {
      const alert = { type: 'price_below', targetPrice };

      expect(AlertRules.isHit(alert, quote(lastPrice))).toBe(expected);
    });
  });

  describe('pct_drop', () => {
    it.each([
      [3230, 3240, true],
      [3240, 3240, true],
      [3250, 3240, false],
    ])('harga %i vs target %i → %s (ARCHITECTURE.md §7: <=)', (lastPrice, targetPrice, expected) => {
      const alert = { type: 'pct_drop', targetPrice, targetPctBps: 1000, basePrice: 3600 };

      expect(AlertRules.isHit(alert, quote(lastPrice))).toBe(expected);
    });
  });

  describe('price_above', () => {
    it.each([
      [4010, 4000, true],
      [4000, 4000, true],
      [3990, 4000, false],
    ])('harga %i vs target %i → %s (ARCHITECTURE.md §7: >=)', (lastPrice, targetPrice, expected) => {
      const alert = { type: 'price_above', targetPrice };

      expect(AlertRules.isHit(alert, quote(lastPrice))).toBe(expected);
    });
  });

  describe('pct_rise', () => {
    it.each([
      [4150, 4140, true],
      [4140, 4140, true],
      [4130, 4140, false],
    ])('harga %i vs target %i → %s (ARCHITECTURE.md §7: >=)', (lastPrice, targetPrice, expected) => {
      const alert = { type: 'pct_rise', targetPrice, targetPctBps: 1500, basePrice: 3600 };

      expect(AlertRules.isHit(alert, quote(lastPrice))).toBe(expected);
    });
  });

  describe('below_avg_30d', () => {
    it.each([
      [4250, 4260, true],
      [4260, 4260, false],
      [4270, 4260, false],
    ])('harga %i vs avg30 %i → %s (ARCHITECTURE.md §7: <)', (lastPrice, avg30, expected) => {
      const alert = { type: 'below_avg_30d', targetPrice: null };

      expect(AlertRules.isHit(alert, quote(lastPrice), avg30)).toBe(expected);
    });
  });

  describe('gagal-tertutup untuk input tidak sah', () => {
    it.each([
      [null, quote(2990), undefined],
      [{ type: 'price_below', targetPrice: 3000 }, null, undefined],
      [{ type: 'price_below', targetPrice: 3000 }, {}, undefined],
      [{ type: 'price_below', targetPrice: 3000 }, quote(0), undefined],
      [{ type: 'price_below', targetPrice: 3000 }, quote(-10), undefined],
      [{ type: 'price_below', targetPrice: 3000 }, quote(2990.5), undefined],
      [{ type: 'price_below', targetPrice: 3000 }, quote(null), undefined],
      [{ type: 'price_below', targetPrice: 0 }, quote(2990), undefined],
      [{ type: 'price_below', targetPrice: -3000 }, quote(2990), undefined],
      [{ type: 'price_below', targetPrice: 3000.5 }, quote(2990), undefined],
      [{ type: 'price_below', targetPrice: null }, quote(2990), undefined],
      [{ type: 'price_above', targetPrice: null }, quote(4010), undefined],
      [{ type: 'pct_drop', targetPrice: null }, quote(3230), undefined],
      [{ type: 'pct_rise', targetPrice: null }, quote(4150), undefined],
      [{ type: 'below_avg_30d' }, quote(4250), null],
      [{ type: 'below_avg_30d' }, quote(4250), undefined],
      [{ type: 'below_avg_30d' }, quote(4250), 0],
      [{ type: 'below_avg_30d' }, quote(4250), -4260],
      [{ type: 'below_avg_30d' }, quote(4250), 4260.5],
      [{ type: 'unknown', targetPrice: 3000 }, quote(2990), undefined],
      [{ type: 'price_auto', targetPrice: 3000 }, quote(2990), undefined],
      [{}, quote(2990), undefined],
    ])('alert=%j quote=%j avg30=%j → false', (alert, quoteValue, avg30) => {
      expect(AlertRules.isHit(alert, quoteValue, avg30)).toBe(false);
    });
  });
});
