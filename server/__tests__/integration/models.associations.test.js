const {
  User, Subscription, Stock, Alert, PriceDaily, Analysis,
} = require('../../models');
const { createStock } = require('../factories/stockFactory');
const { createAlert } = require('../factories/alertFactory');

describe('asosiasi User–Subscription–Alert–Stock–PriceDaily–Analysis', () => {
  it('User.hasMany Subscription dan Alert; Alert.belongsTo User dan Stock', async () => {
    const user = await User.create({
      telegramId: 910000001,
      name: 'Sari',
      timezone: 'Asia/Jakarta',
    });
    const stock = await createStock({ symbol: 'ANTM', name: 'Aneka Tambang' });
    const subscription = await Subscription.create({
      UserId: user.id,
      status: 'pending_payment',
      price: 49000,
    });
    const alert = await createAlert({
      UserId: user.id,
      StockId: stock.id,
      type: 'price_below',
      targetPrice: 1500,
      basePrice: 1600,
    });

    const loadedUser = await User.findByPk(user.id, {
      include: [Subscription, Alert],
    });
    expect(loadedUser.Subscriptions.map((row) => row.id)).toContain(subscription.id);
    expect(loadedUser.Alerts.map((row) => row.id)).toContain(alert.id);

    const loadedAlert = await Alert.findByPk(alert.id, {
      include: [User, Stock],
    });
    expect(loadedAlert.User.id).toBe(user.id);
    expect(loadedAlert.Stock.symbol).toBe('ANTM');
  });

  it('Stock.hasMany Alert, PriceDaily, Analysis', async () => {
    const stock = await createStock({ symbol: 'GOTO', name: 'GoTo Gojek Tokopedia' });
    const alert = await createAlert({ StockId: stock.id, type: 'price_above', targetPrice: 80, basePrice: 70 });
    const daily = await PriceDaily.create({
      StockId: stock.id,
      tradeDate: '2026-09-22',
      open: 70,
      high: 72,
      low: 69,
      close: 71,
      volume: 1000,
    });
    const analysis = await Analysis.create({
      StockId: stock.id,
      scope: 'alert_context',
      tradeDate: '2026-09-22',
      inputHash: 'hash-goto',
      metrics: { avg30Close: 71 },
      insight: null,
      tokensUsed: 0,
    });

    const loaded = await Stock.findByPk(stock.id, {
      include: [Alert, PriceDaily, Analysis],
    });

    expect(loaded.Alerts.map((row) => row.id)).toContain(alert.id);
    expect(loaded.PriceDailies.map((row) => row.id)).toContain(daily.id);
    expect(loaded.Analyses.map((row) => row.id)).toContain(analysis.id);
  });

  it('Alert reactivation memakai reactivatedFromId nullable, 0..N child (D4)', async () => {
    const original = await createAlert({
      status: 'cancelled',
      cancelledAt: new Date('2026-09-23T04:00:00Z'),
    });
    const child = await createAlert({
      UserId: original.UserId,
      StockId: original.StockId,
      reactivatedFromId: original.id,
      source: 'callback',
      rawMessage: null,
    });

    const loadedChild = await Alert.findByPk(child.id, {
      include: [{ model: Alert, as: 'reactivatedFrom' }],
    });
    expect(loadedChild.reactivatedFrom.id).toBe(original.id);

    const loadedParent = await Alert.findByPk(original.id, {
      include: [{ model: Alert, as: 'reactivations' }],
    });
    expect(loadedParent.reactivations).toHaveLength(1);
    expect(original.reactivatedFromId).toBeNull();
  });
});

describe('rawMessage tidak masuk log', () => {
  it('menyimpan rawMessage di DB tanpa mencetaknya ke console.log atau console.error', async () => {
    const rawMessage = 'pesan-audit-rahasia-bbca-3000-xyz';
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const alert = await createAlert({ rawMessage });
      const stored = await Alert.findByPk(alert.id);

      expect(stored.rawMessage).toBe(rawMessage);

      const printed = [...logSpy.mock.calls, ...errorSpy.mock.calls]
        .map((args) => args.map((value) => String(value)).join(' '))
        .join('\n');
      expect(printed).not.toContain(rawMessage);
    } finally {
      logSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });
});
