const { Subscription, Stock, Alert, PriceDaily, Analysis, User } = require('../../models');
const { createStock } = require('../factories/stockFactory');
const { createAlert } = require('../factories/alertFactory');

async function createUser(telegramId) {
  return User.create({
    telegramId,
    name: 'Budi',
    timezone: 'Asia/Jakarta',
  });
}

describe('Subscriptions constraints', () => {
  it('menyimpan status enum, price integer, paymentRef nullable unique', async () => {
    const user = await createUser(900000001);
    const pending = await Subscription.create({
      UserId: user.id,
      status: 'pending_payment',
      price: 49000,
      paymentRef: null,
    });

    expect(pending.price).toBe(49000);
    expect(pending.paymentRef).toBeNull();
    expect(Number.isInteger(pending.price)).toBe(true);

    await Subscription.create({
      UserId: user.id,
      status: 'expired',
      price: 49000,
      paymentRef: null,
    });

    await Subscription.create({
      UserId: user.id,
      status: 'cancelled',
      price: 49000,
      paymentRef: 'pay-1',
    });

    await expect(Subscription.create({
      UserId: user.id,
      status: 'cancelled',
      price: 49000,
      paymentRef: 'pay-1',
    })).rejects.toThrow();
  });

  it('menolak status di luar enum', async () => {
    const user = await createUser(900000002);
    await expect(Subscription.create({
      UserId: user.id,
      status: 'trial',
      price: 49000,
    })).rejects.toThrow();
  });

  it('menolak price negatif dan menerima price 0', async () => {
    const user = await createUser(900000004);
    const freeSnapshot = await Subscription.create({
      UserId: user.id,
      status: 'cancelled',
      price: 0,
    });
    expect(freeSnapshot.price).toBe(0);

    await expect(Subscription.create({
      UserId: user.id,
      status: 'pending_payment',
      price: -1,
    })).rejects.toThrow();
  });

  it('hanya satu subscription active per user', async () => {
    const user = await createUser(900000003);
    await Subscription.create({
      UserId: user.id,
      status: 'active',
      price: 49000,
      startedAt: new Date('2026-09-23T03:15:00Z'),
      expiresAt: new Date('2026-10-23T03:15:00Z'),
    });

    await expect(Subscription.create({
      UserId: user.id,
      status: 'active',
      price: 49000,
      startedAt: new Date('2026-09-24T03:15:00Z'),
      expiresAt: new Date('2026-10-24T03:15:00Z'),
    })).rejects.toThrow();
  });
});

describe('Stocks constraints', () => {
  it('symbol unik, default isIndex false dan isActive true', async () => {
    const stock = await createStock({ symbol: 'BBCA', name: 'Bank Central Asia Tbk' });

    expect(stock.isIndex).toBe(false);
    expect(stock.isActive).toBe(true);

    await expect(createStock({ symbol: 'BBCA', name: 'Duplikat' })).rejects.toThrow();
  });

  it('menerima IHSG sebagai indeks dan menolak symbol tidak sah', async () => {
    const ihsg = await Stock.create({
      symbol: 'IHSG',
      name: 'Indeks Harga Saham Gabungan',
      isIndex: true,
      isActive: true,
    });
    expect(ihsg.isIndex).toBe(true);

    await expect(Stock.create({
      symbol: 'bbca',
      name: 'huruf kecil',
    })).rejects.toThrow();

    await expect(Stock.create({
      symbol: 'ABC',
      name: 'tiga huruf',
    })).rejects.toThrow();
  });

  it('mengizinkan symbol indeks non-4-huruf hanya jika isIndex true', async () => {
    const idx30 = await Stock.create({
      symbol: 'IDX30',
      name: 'Indeks IDX30',
      isIndex: true,
      isActive: true,
    });
    expect(idx30.symbol).toBe('IDX30');
    expect(idx30.isIndex).toBe(true);

    const jkse = await Stock.create({
      symbol: '^JKSE',
      name: 'Jakarta Composite',
      isIndex: true,
      isActive: true,
    });
    expect(jkse.symbol).toBe('^JKSE');

    await expect(Stock.create({
      symbol: 'IDX30',
      name: 'bukan indeks',
      isIndex: false,
    })).rejects.toThrow();

    await expect(Stock.create({
      symbol: '',
      name: 'kosong',
      isIndex: true,
    })).rejects.toThrow();
  });
});

describe('Alerts nullable, enum, dan integer', () => {
  it('price_below menyimpan targetPrice integer dan targetPctBps null', async () => {
    const alert = await createAlert({ type: 'price_below', targetPrice: 3000 });

    expect(alert.targetPrice).toBe(3000);
    expect(alert.targetPctBps).toBeNull();
    expect(alert.basePrice).toBe(3120);
    expect(alert.status).toBe('active');
    expect(Number.isInteger(alert.targetPrice)).toBe(true);
    expect(Number.isInteger(alert.basePrice)).toBe(true);
  });

  it('below_avg_30d boleh targetPrice null; type lain wajib targetPrice', async () => {
    const avgAlert = await createAlert({
      type: 'below_avg_30d',
      targetPrice: null,
      targetPctBps: null,
    });
    expect(avgAlert.targetPrice).toBeNull();

    await expect(createAlert({
      type: 'price_above',
      targetPrice: null,
    })).rejects.toThrow();
  });

  it('targetPctBps hanya untuk pct_drop/pct_rise dan dalam 1..9000', async () => {
    const pct = await createAlert({
      type: 'pct_drop',
      targetPrice: 2808,
      targetPctBps: 1000,
    });
    expect(pct.targetPctBps).toBe(1000);

    await expect(createAlert({
      type: 'price_below',
      targetPrice: 3000,
      targetPctBps: 1000,
    })).rejects.toThrow();

    await expect(createAlert({
      type: 'pct_rise',
      targetPrice: 3432,
      targetPctBps: null,
    })).rejects.toThrow();

    await expect(createAlert({
      type: 'pct_drop',
      targetPrice: 2808,
      targetPctBps: 9001,
    })).rejects.toThrow();
  });

  it('menolak type/status/source di luar enum dan basePrice <= 0', async () => {
    await expect(createAlert({ type: 'volume_spike' })).rejects.toThrow();
    await expect(createAlert({ status: 'paused' })).rejects.toThrow();
    await expect(createAlert({ source: 'sms' })).rejects.toThrow();
    await expect(createAlert({ basePrice: 0 })).rejects.toThrow();
  });

  it('menolak triggeredPrice <= 0 dan menerima triggeredPrice positif', async () => {
    const triggered = await createAlert({
      status: 'triggered',
      triggeredAt: new Date('2026-09-23T03:20:04Z'),
      triggeredPrice: 2990,
    });
    expect(triggered.triggeredPrice).toBe(2990);

    await expect(createAlert({
      status: 'triggered',
      triggeredAt: new Date('2026-09-23T03:20:04Z'),
      triggeredPrice: 0,
    })).rejects.toThrow();

    await expect(createAlert({
      status: 'triggered',
      triggeredAt: new Date('2026-09-23T03:20:04Z'),
      triggeredPrice: -10,
    })).rejects.toThrow();
  });

  it('satu alert lama boleh punya lebih dari satu reactivation child (D4 / ERD 0..N)', async () => {
    const original = await createAlert({ status: 'triggered', triggeredAt: new Date('2026-09-23T03:20:04Z'), triggeredPrice: 2990 });
    const first = await createAlert({
      UserId: original.UserId,
      StockId: original.StockId,
      reactivatedFromId: original.id,
      rawMessage: null,
      source: 'callback',
    });
    const second = await createAlert({
      UserId: original.UserId,
      StockId: original.StockId,
      reactivatedFromId: original.id,
      rawMessage: null,
      source: 'callback',
    });

    expect(first.reactivatedFromId).toBe(original.id);
    expect(second.reactivatedFromId).toBe(original.id);
    expect(await Alert.count({ where: { reactivatedFromId: original.id } })).toBe(2);
  });
});

describe('PriceDailies dan Analyses constraints', () => {
  it('PriceDailies unik per saham per tradeDate dan menyimpan volume bigint', async () => {
    const stock = await createStock({ symbol: 'TLKM', name: 'Telkom Indonesia' });
    const row = await PriceDaily.create({
      StockId: stock.id,
      tradeDate: '2026-09-23',
      open: 3600,
      high: 3650,
      low: 3580,
      close: 3620,
      volume: 12345678901,
    });

    expect(row.tradeDate).toBe('2026-09-23');
    expect(row.close).toBe(3620);
    expect(String(row.volume)).toBe('12345678901');

    await expect(PriceDaily.create({
      StockId: stock.id,
      tradeDate: '2026-09-23',
      open: 3600,
      high: 3650,
      low: 3580,
      close: 3620,
      volume: 1,
    })).rejects.toThrow();
  });

  it('menolak OHLC atau volume negatif dan open/close di luar [low, high]', async () => {
    const stock = await createStock({ symbol: 'ASII', name: 'Astra International' });
    const valid = {
      StockId: stock.id,
      tradeDate: '2026-09-23',
      open: 5000,
      high: 5100,
      low: 4900,
      close: 5050,
      volume: 100,
    };

    await PriceDaily.create(valid);

    await expect(PriceDaily.create({
      ...valid, tradeDate: '2026-09-22', open: -1, low: -1,
    })).rejects.toThrow();
    await expect(PriceDaily.create({
      ...valid, tradeDate: '2026-09-21', high: -1, low: -2, open: -1, close: 1,
    })).rejects.toThrow();
    await expect(PriceDaily.create({
      ...valid, tradeDate: '2026-09-20', low: -1, open: 0,
    })).rejects.toThrow();
    await expect(PriceDaily.create({ ...valid, tradeDate: '2026-09-19', volume: -1 })).rejects.toThrow();
    await expect(PriceDaily.create({ ...valid, tradeDate: '2026-09-18', open: 4800 })).rejects.toThrow();
    await expect(PriceDaily.create({ ...valid, tradeDate: '2026-09-17', open: 5200 })).rejects.toThrow();
    await expect(PriceDaily.create({ ...valid, tradeDate: '2026-09-16', close: 4800 })).rejects.toThrow();
    await expect(PriceDaily.create({ ...valid, tradeDate: '2026-09-15', close: 5200 })).rejects.toThrow();
  });

  it('Analyses unik per saham per scope per hari; insight boleh null', async () => {
    const stock = await createStock({ symbol: 'BBRI', name: 'Bank Rakyat Indonesia' });
    const first = await Analysis.create({
      StockId: stock.id,
      scope: 'alert_context',
      tradeDate: '2026-09-23',
      inputHash: 'abc123',
      metrics: { change5dBps: -830, avg30Close: 3210 },
      insight: null,
      tokensUsed: 0,
    });

    expect(first.insight).toBeNull();
    expect(first.metrics.avg30Close).toBe(3210);

    await expect(Analysis.create({
      StockId: stock.id,
      scope: 'alert_context',
      tradeDate: '2026-09-23',
      inputHash: 'def456',
      metrics: { change5dBps: -100 },
      insight: 'narasi',
      tokensUsed: 10,
    })).rejects.toThrow();

    await expect(Analysis.create({
      StockId: stock.id,
      scope: 'daily_summary',
      tradeDate: '2026-09-24',
      inputHash: 'ghi789',
      metrics: {},
      tokensUsed: 0,
    })).rejects.toThrow();
  });

  it('menolak tokensUsed negatif', async () => {
    const stock = await createStock({ symbol: 'UNVR', name: 'Unilever Indonesia' });
    await expect(Analysis.create({
      StockId: stock.id,
      scope: 'alert_context',
      tradeDate: '2026-09-23',
      inputHash: 'neg-tokens',
      metrics: { avg30Close: 3210 },
      insight: null,
      tokensUsed: -1,
    })).rejects.toThrow();
  });
});
