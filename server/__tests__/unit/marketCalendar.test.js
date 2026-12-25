jest.mock('../../config/marketHolidays', () => []);

const MarketCalendar = require('../../market/marketCalendar');
const marketHolidays = require('../../config/marketHolidays');

// WIB = UTC+7. Contoh TESTING.md: Rabu 23 Sep 2026, 10:15 WIB = 03:15 UTC.
const MONDAY = '2026-09-21';
const TUESDAY = '2026-09-22';
const WEDNESDAY = '2026-09-23';
const THURSDAY = '2026-09-24';
const FRIDAY = '2026-09-25';
const SATURDAY = '2026-09-26';
const SUNDAY = '2026-09-27';

function utc(iso) {
  return new Date(iso);
}

describe('marketCalendar', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalForceOpen = process.env.MARKET_FORCE_OPEN;

  beforeEach(() => {
    marketHolidays.length = 0;
    process.env.NODE_ENV = 'test';
    delete process.env.MARKET_FORCE_OPEN;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalForceOpen === undefined) {
      delete process.env.MARKET_FORCE_OPEN;
    } else {
      process.env.MARKET_FORCE_OPEN = originalForceOpen;
    }
  });

  describe('tradeDateOf', () => {
    it('mengembalikan tanggal WIB YYYY-MM-DD untuk Rabu 10:15 WIB', () => {
      expect(MarketCalendar.tradeDateOf(utc('2026-09-23T03:15:00Z'))).toBe(WEDNESDAY);
    });

    it('16:59 UTC masih tanggal WIB yang sama (23:59 WIB)', () => {
      expect(MarketCalendar.tradeDateOf(utc('2026-09-23T16:59:00Z'))).toBe(WEDNESDAY);
    });

    it('17:00 UTC berganti ke tanggal WIB berikutnya (00:00 WIB)', () => {
      expect(MarketCalendar.tradeDateOf(utc('2026-09-23T17:00:00Z'))).toBe(THURSDAY);
    });

    it.each([undefined, null, '2026-09-23', new Date('invalid')])(
      'melempar BadRequest kalau now tidak valid: %j',
      (now) => {
        expect(() => MarketCalendar.tradeDateOf(now)).toThrow(
          expect.objectContaining({ name: 'BadRequest' }),
        );
      },
    );
  });

  describe('isTradingDay', () => {
    it.each([MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY])(
      'hari kerja %s adalah hari bursa',
      (tradeDate) => {
        expect(MarketCalendar.isTradingDay(tradeDate)).toBe(true);
      },
    );

    it.each([SATURDAY, SUNDAY])('akhir pekan %s bukan hari bursa', (tradeDate) => {
      expect(MarketCalendar.isTradingDay(tradeDate)).toBe(false);
    });

    it('menerima Date dan memakai tanggal WIB, bukan tanggal UTC', () => {
      // Sabtu 26 Sep 17:00 UTC = Minggu 27 Sep 00:00 WIB
      expect(MarketCalendar.isTradingDay(utc('2026-09-26T17:00:00Z'))).toBe(false);
      expect(MarketCalendar.isTradingDay(utc('2026-09-23T03:15:00Z'))).toBe(true);
    });

    it('hari libur di marketHolidays bukan hari bursa', () => {
      marketHolidays.push(WEDNESDAY);

      expect(MarketCalendar.isTradingDay(WEDNESDAY)).toBe(false);
      expect(MarketCalendar.isTradingDay(utc('2026-09-23T03:15:00Z'))).toBe(false);
    });

    it.each([undefined, null, '23-09-2026', '2026-13-01', '2026-02-30', new Date('invalid')])(
      'melempar BadRequest kalau date tidak valid: %j',
      (date) => {
        expect(() => MarketCalendar.isTradingDay(date)).toThrow(
          expect.objectContaining({ name: 'BadRequest' }),
        );
      },
    );
  });

  describe('isInSession', () => {
    it.each([
      ['Senin buka 09:00', '2026-09-21T02:00:00Z', true],
      ['Senin sebelum buka 08:59', '2026-09-21T01:59:00Z', false],
      ['Selasa sesi I 10:15', '2026-09-22T03:15:00Z', true],
      ['Rabu tutup sesi I 12:00', '2026-09-23T05:00:00Z', true],
      ['Rabu delay sesi I 12:15', '2026-09-23T05:15:00Z', true],
      ['Rabu setelah delay sesi I 12:16', '2026-09-23T05:16:00Z', false],
      ['Rabu istirahat siang 12:30', '2026-09-23T05:30:00Z', false],
      ['Rabu sebelum sesi II 13:29', '2026-09-23T06:29:00Z', false],
      ['Rabu buka sesi II 13:30', '2026-09-23T06:30:00Z', true],
      ['Kamis tutup 16:00', '2026-09-24T09:00:00Z', true],
      ['Kamis delay 16:15', '2026-09-24T09:15:00Z', true],
      ['Kamis setelah delay 16:16', '2026-09-24T09:16:00Z', false],
    ])('%s → %s', (_label, iso, expected) => {
      expect(MarketCalendar.isInSession(utc(iso))).toBe(expected);
    });

    it.each([
      ['Jumat buka 09:00', '2026-09-25T02:00:00Z', true],
      ['Jumat tutup sesi I 11:30', '2026-09-25T04:30:00Z', true],
      ['Jumat delay sesi I 11:45', '2026-09-25T04:45:00Z', true],
      ['Jumat setelah delay sesi I 11:46', '2026-09-25T04:46:00Z', false],
      ['Jumat istirahat 12:00', '2026-09-25T05:00:00Z', false],
      ['Jumat sebelum sesi II 13:59', '2026-09-25T06:59:00Z', false],
      ['Jumat buka sesi II 14:00', '2026-09-25T07:00:00Z', true],
      ['Jumat tutup 16:00', '2026-09-25T09:00:00Z', true],
      ['Jumat delay 16:15', '2026-09-25T09:15:00Z', true],
      ['Jumat setelah delay 16:16', '2026-09-25T09:16:00Z', false],
    ])('%s → %s', (_label, iso, expected) => {
      expect(MarketCalendar.isInSession(utc(iso))).toBe(expected);
    });

    it.each([
      ['Sabtu 10:15 WIB', '2026-09-26T03:15:00Z'],
      ['Minggu 10:15 WIB', '2026-09-27T03:15:00Z'],
    ])('%s di luar sesi', (_label, iso) => {
      expect(MarketCalendar.isInSession(utc(iso))).toBe(false);
    });

    it('hari libur di marketHolidays membuat isInSession false meski jam sesi', () => {
      marketHolidays.push(WEDNESDAY);

      expect(MarketCalendar.isInSession(utc('2026-09-23T03:15:00Z'))).toBe(false);
    });

    it('MARKET_FORCE_OPEN=true di NODE_ENV=test membuka akhir pekan', () => {
      process.env.MARKET_FORCE_OPEN = 'true';

      expect(MarketCalendar.isInSession(utc('2026-09-26T03:15:00Z'))).toBe(true);
    });

    it('MARKET_FORCE_OPEN=true di NODE_ENV=development membuka akhir pekan', () => {
      process.env.NODE_ENV = 'development';
      process.env.MARKET_FORCE_OPEN = 'true';

      expect(MarketCalendar.isInSession(utc('2026-09-26T03:15:00Z'))).toBe(true);
    });

    it('MARKET_FORCE_OPEN=true diabaikan kalau NODE_ENV=production', () => {
      process.env.NODE_ENV = 'production';
      process.env.MARKET_FORCE_OPEN = 'true';

      expect(MarketCalendar.isInSession(utc('2026-09-26T03:15:00Z'))).toBe(false);
      expect(MarketCalendar.isInSession(utc('2026-09-23T03:15:00Z'))).toBe(true);
    });

    it.each(['false', 'TRUE', '1', ''])(
      'MARKET_FORCE_OPEN=%j tidak membuka akhir pekan',
      (value) => {
        process.env.MARKET_FORCE_OPEN = value;

        expect(MarketCalendar.isInSession(utc('2026-09-26T03:15:00Z'))).toBe(false);
      },
    );

    it('MARKET_FORCE_OPEN tidak mengubah isTradingDay di akhir pekan', () => {
      process.env.MARKET_FORCE_OPEN = 'true';

      expect(MarketCalendar.isTradingDay(SATURDAY)).toBe(false);
    });

    it.each([undefined, null, new Date('invalid')])(
      'melempar BadRequest kalau now tidak valid: %j',
      (now) => {
        expect(() => MarketCalendar.isInSession(now)).toThrow(
          expect.objectContaining({ name: 'BadRequest' }),
        );
      },
    );
  });
});
