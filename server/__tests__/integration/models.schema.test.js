const path = require('path');
const { sequelize, Sequelize } = require('../../models');

const NEW_MIGRATIONS = [
  '20260902000000-create-subscriptions.js',
  '20260902000001-create-stocks.js',
  '20260902000002-create-alerts.js',
  '20260902000003-create-price-dailies.js',
  '20260902000004-create-analyses.js',
];

async function runMigration(fileName, direction) {
  const migration = require(path.join(__dirname, '../../migrations', fileName));
  await migration[direction](sequelize.getQueryInterface(), Sequelize);
}

async function tableExists(tableName) {
  const [rows] = await sequelize.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = :tableName`,
    { replacements: { tableName } },
  );
  return rows.length > 0;
}

async function columnInfo(tableName, columnName) {
  const [rows] = await sequelize.query(
    `SELECT data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = :tableName AND column_name = :columnName`,
    { replacements: { tableName, columnName } },
  );
  return rows[0] || null;
}

async function indexNames(tableName) {
  const [rows] = await sequelize.query(
    `SELECT indexname, indexdef FROM pg_indexes
     WHERE schemaname = 'public' AND tablename = :tableName`,
    { replacements: { tableName } },
  );
  return rows;
}

async function constraintDefs(tableName) {
  const [rows] = await sequelize.query(
    `SELECT conname, pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE conrelid = :tableName::regclass`,
    { replacements: { tableName: `"${tableName}"` } },
  );
  return rows;
}

async function foreignKeys(tableName) {
  const [rows] = await sequelize.query(
    `SELECT
        kcu.column_name,
        ccu.table_name AS foreign_table,
        rc.delete_rule
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu
       ON tc.constraint_name = kcu.constraint_name
     JOIN information_schema.constraint_column_usage ccu
       ON ccu.constraint_name = tc.constraint_name
     JOIN information_schema.referential_constraints rc
       ON rc.constraint_name = tc.constraint_name
     WHERE tc.table_schema = 'public'
       AND tc.table_name = :tableName
       AND tc.constraint_type = 'FOREIGN KEY'`,
    { replacements: { tableName } },
  );
  return rows;
}

describe('Users schema tetap tanpa kolom plan', () => {
  it('tidak menambah kolom plan di tabel Users', async () => {
    const plan = await columnInfo('Users', 'plan');
    expect(plan).toBeNull();
  });
});

describe('kolom dan tipe integer sesuai ARCHITECTURE.md §2', () => {
  it('Subscriptions.price bertipe integer rupiah', async () => {
    const column = await columnInfo('Subscriptions', 'price');
    expect(column.data_type).toBe('integer');
  });

  it('Alerts memakai integer untuk harga dan targetPctBps', async () => {
    expect((await columnInfo('Alerts', 'targetPrice')).data_type).toBe('integer');
    expect((await columnInfo('Alerts', 'targetPctBps')).data_type).toBe('integer');
    expect((await columnInfo('Alerts', 'basePrice')).data_type).toBe('integer');
    expect((await columnInfo('Alerts', 'triggeredPrice')).data_type).toBe('integer');
  });

  it('PriceDailies OHLC integer dan volume bigint', async () => {
    expect((await columnInfo('PriceDailies', 'open')).data_type).toBe('integer');
    expect((await columnInfo('PriceDailies', 'high')).data_type).toBe('integer');
    expect((await columnInfo('PriceDailies', 'low')).data_type).toBe('integer');
    expect((await columnInfo('PriceDailies', 'close')).data_type).toBe('integer');
    expect((await columnInfo('PriceDailies', 'volume')).data_type).toBe('bigint');
    expect((await columnInfo('PriceDailies', 'tradeDate')).data_type).toBe('date');
  });

  it('Analyses.metrics jsonb, insight nullable, tokensUsed integer, tradeDate date', async () => {
    expect((await columnInfo('Analyses', 'metrics')).data_type).toBe('jsonb');
    expect((await columnInfo('Analyses', 'insight')).is_nullable).toBe('YES');
    expect((await columnInfo('Analyses', 'tokensUsed')).data_type).toBe('integer');
    expect((await columnInfo('Analyses', 'tradeDate')).data_type).toBe('date');
  });

  it('tidak memakai numeric/real/double untuk harga atau persen', async () => {
    const [rows] = await sequelize.query(
      `SELECT table_name, column_name, data_type
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name IN ('Subscriptions', 'Alerts', 'PriceDailies')
         AND column_name IN (
           'price', 'targetPrice', 'targetPctBps', 'basePrice', 'triggeredPrice',
           'open', 'high', 'low', 'close'
         )
         AND data_type IN ('numeric', 'real', 'double precision', 'decimal')`,
    );
    expect(rows).toEqual([]);
  });
});

describe('unique constraint dan index sesuai ERD.md', () => {
  it('Subscriptions.paymentRef unique dan hanya satu subscription active per user', async () => {
    const indexes = await indexNames('Subscriptions');
    const defs = indexes.map((row) => row.indexdef).join('\n');
    expect(defs).toMatch(/UNIQUE.*paymentRef/i);
    expect(indexes.some((row) => row.indexname === 'one_active_sub')).toBe(true);
    expect(defs).toMatch(/one_active_sub[\s\S]*WHERE .*status.*=.*'active'/i);
  });

  it('Stocks.symbol unique', async () => {
    const defs = (await constraintDefs('Stocks')).map((row) => row.def).join('\n');
    const indexes = (await indexNames('Stocks')).map((row) => row.indexdef).join('\n');
    expect(`${defs}\n${indexes}`).toMatch(/UNIQUE.*symbol/i);
  });

  it('PriceDailies unik per StockId + tradeDate', async () => {
    const defs = (await constraintDefs('PriceDailies')).map((row) => row.def).join('\n');
    const indexes = (await indexNames('PriceDailies')).map((row) => row.indexdef).join('\n');
    expect(`${defs}\n${indexes}`).toMatch(/UNIQUE.*"StockId".*tradeDate|UNIQUE.*tradeDate.*"StockId"/i);
  });

  it('Analyses unik per StockId + scope + tradeDate', async () => {
    const defs = (await constraintDefs('Analyses')).map((row) => row.def).join('\n');
    const indexes = (await indexNames('Analyses')).map((row) => row.indexdef).join('\n');
    expect(`${defs}\n${indexes}`).toMatch(/UNIQUE.*"StockId".*scope.*tradeDate|UNIQUE.*scope.*"StockId".*tradeDate/i);
  });

  it('index query Alerts, PriceDailies, dan Subscriptions sesuai ERD.md §3', async () => {
    const alertIndexes = (await indexNames('Alerts')).map((row) => row.indexdef).join('\n');
    const dailyIndexes = (await indexNames('PriceDailies')).map((row) => row.indexdef).join('\n');
    const subIndexes = (await indexNames('Subscriptions')).map((row) => row.indexdef).join('\n');

    expect(alertIndexes).toMatch(/status.*StockId|StockId.*status/i);
    expect(alertIndexes).toMatch(/WHERE .*status.*=.*'active'/i);
    expect(alertIndexes).toMatch(/UserId.*status.*createdAt/i);
    expect(dailyIndexes).toMatch(/StockId.*tradeDate/i);
    expect(subIndexes).toMatch(/UserId.*status.*expiresAt/i);
  });
});

describe('foreign key ON DELETE sesuai ERD.md §3', () => {
  it('Alerts.UserId dan Alerts.StockId RESTRICT, reactivatedFromId SET NULL', async () => {
    const fks = await foreignKeys('Alerts');
    const byColumn = Object.fromEntries(fks.map((row) => [row.column_name, row]));

    expect(byColumn.UserId.foreign_table).toBe('Users');
    expect(byColumn.UserId.delete_rule).toBe('RESTRICT');
    expect(byColumn.StockId.foreign_table).toBe('Stocks');
    expect(byColumn.StockId.delete_rule).toBe('RESTRICT');
    expect(byColumn.reactivatedFromId.foreign_table).toBe('Alerts');
    expect(byColumn.reactivatedFromId.delete_rule).toBe('SET NULL');
  });

  it('Subscriptions.UserId RESTRICT; PriceDailies dan Analyses CASCADE', async () => {
    const sub = await foreignKeys('Subscriptions');
    const daily = await foreignKeys('PriceDailies');
    const analyses = await foreignKeys('Analyses');

    expect(sub.find((row) => row.column_name === 'UserId').delete_rule).toBe('RESTRICT');
    expect(daily.find((row) => row.column_name === 'StockId').delete_rule).toBe('CASCADE');
    expect(analyses.find((row) => row.column_name === 'StockId').delete_rule).toBe('CASCADE');
  });
});

describe('CHECK constraint enum dan aturan alert sesuai ERD.md §3', () => {
  it('menyimpan CHECK enum Subscriptions, Alerts, Stocks, Analyses', async () => {
    const stocks = (await constraintDefs('Stocks')).map((row) => row.def).join('\n');
    const alerts = (await constraintDefs('Alerts')).map((row) => row.def).join('\n');
    const subscriptions = (await constraintDefs('Subscriptions')).map((row) => row.def).join('\n');
    const analyses = (await constraintDefs('Analyses')).map((row) => row.def).join('\n');
    const dailies = (await constraintDefs('PriceDailies')).map((row) => row.def).join('\n');

    expect(stocks).toMatch(/\^\[A-Z\]\{4\}\$/);
    expect(subscriptions).toMatch(/pending_payment/);
    expect(alerts).toMatch(/price_below/);
    expect(alerts).toMatch(/below_avg_30d/);
    expect(alerts).toMatch(/triggered/);
    expect(alerts).toMatch(/dashboard/);
    expect(analyses).toMatch(/alert_context/);
    expect(dailies).toMatch(/close.*>.*0/);
    expect(dailies).toMatch(/low.*<=.*high/);
    expect(dailies).toMatch(/open.*>=.*0/);
    expect(dailies).toMatch(/volume.*>=.*0/);
    expect(dailies).toMatch(/open.*BETWEEN.*low.*high|open.*>=.*low/);
    expect(subscriptions).toMatch(/price.*>=.*0/);
    expect(analyses).toMatch(/tokensUsed.*>=.*0/);
    expect(alerts).toMatch(/triggeredPrice.*IS NULL.*triggeredPrice.*>.*0|triggeredPrice.*>.*0/);
  });
});

describe('migration down lalu up untuk lima tabel baru', () => {
  afterAll(async () => {
    for (const fileName of NEW_MIGRATIONS) {
      if (!(await tableExists(fileName.includes('subscription')
        ? 'Subscriptions'
        : fileName.includes('stocks')
          ? 'Stocks'
          : fileName.includes('alerts')
            ? 'Alerts'
            : fileName.includes('price-dailies')
              ? 'PriceDailies'
              : 'Analyses'))) {
        await runMigration(fileName, 'up');
      }
    }
  });

  it('down menghapus lima tabel baru tanpa menghapus Users, lalu up membuatnya lagi', async () => {
    for (const fileName of [...NEW_MIGRATIONS].reverse()) {
      await runMigration(fileName, 'down');
    }

    expect(await tableExists('Users')).toBe(true);
    expect(await tableExists('Subscriptions')).toBe(false);
    expect(await tableExists('Stocks')).toBe(false);
    expect(await tableExists('Alerts')).toBe(false);
    expect(await tableExists('PriceDailies')).toBe(false);
    expect(await tableExists('Analyses')).toBe(false);

    for (const fileName of NEW_MIGRATIONS) {
      await runMigration(fileName, 'up');
    }

    expect(await tableExists('Subscriptions')).toBe(true);
    expect(await tableExists('Stocks')).toBe(true);
    expect(await tableExists('Alerts')).toBe(true);
    expect(await tableExists('PriceDailies')).toBe(true);
    expect(await tableExists('Analyses')).toBe(true);
    expect(await columnInfo('Users', 'plan')).toBeNull();
  });
});
