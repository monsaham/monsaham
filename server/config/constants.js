// config/constants.js
//
// Semua angka "ajaib" wajib didefinisikan di sini (STYLE.md §14).
// Hanya owner yang boleh mengubah file ini.

const TRIAL_DAYS = 7;
const MEMBER_DAYS = 30;
const FREE_ALERT_LIMIT = 2;
const MEMBER_ALERT_LIMIT = 50;

const CONFIRMATION_TTL_SECONDS = 300;
const OTP_MAX_ATTEMPTS = 3;

const AI_CALL_TIMEOUT_MS = 20000;
const MARKET_CALL_TIMEOUT_MS = 10000;
const QUOTE_CACHE_TTL_SECONDS = 300;
const QUOTE_SANITY_MAX_BPS = 3500;       // 35% dari penutupan kemarin
const DATA_DELAY_MINUTES = 15;

const AVG_WINDOW_DAYS = 30;
const HISTORY_BACKFILL_DAYS = 60;
const MAX_HISTORY_DAYS = 90;

const MARKET_TIMEZONE = 'Asia/Jakarta';
const ALERT_CHECK_CRON = '*/5 8-16 * * 1-5';   // marketCalendar yang menyaring jam persisnya
const EOD_CRON = '30 16 * * 1-5';
const EXPIRY_CRON = '5 0 * * *';
const STOCK_SYNC_CRON = '0 7 * * 1';

// WAJIB dicek ulang ke jadwal resmi IDX sebelum rilis.
const MARKET_SESSIONS = {
  mondayToThursday: [{ start: '09:00', end: '12:00' }, { start: '13:30', end: '16:00' }],
  friday:           [{ start: '09:00', end: '11:30' }, { start: '14:00', end: '16:00' }],
};

// WAJIB dicek ulang ke peraturan fraksi harga IDX terbaru sebelum rilis.
const TICK_SIZE_TABLE = [
  { below: 200, tick: 1 },
  { below: 500, tick: 2 },
  { below: 2000, tick: 5 },
  { below: 5000, tick: 10 },
  { below: Infinity, tick: 25 },
];

// Dicocokkan per kata/frasa utuh, tidak peka huruf besar-kecil (complianceFilter).
const BANNED_PHRASES = [
  'murah', 'mahal', 'diskon', 'undervalued', 'overvalued', 'cuan',
  'saatnya beli', 'saatnya jual', 'layak beli', 'layak dibeli', 'layak jual',
  'sebaiknya beli', 'sebaiknya jual', 'segera beli', 'segera jual',
  'rekomendasi', 'rekomendasikan', 'target harga', 'sinyal beli', 'sinyal jual',
  'pasti naik', 'pasti turun', 'akan naik', 'akan turun', 'berpotensi naik',
  'momen bagus', 'kesempatan emas', 'buy', 'sell',
];

const DISCLAIMER_LINE = 'ℹ️ Pengingat harga, bukan saran investasi.';

module.exports = {
  TRIAL_DAYS, MEMBER_DAYS, FREE_ALERT_LIMIT, MEMBER_ALERT_LIMIT,
  CONFIRMATION_TTL_SECONDS, OTP_MAX_ATTEMPTS,
  AI_CALL_TIMEOUT_MS, MARKET_CALL_TIMEOUT_MS, QUOTE_CACHE_TTL_SECONDS,
  QUOTE_SANITY_MAX_BPS, DATA_DELAY_MINUTES,
  AVG_WINDOW_DAYS, HISTORY_BACKFILL_DAYS, MAX_HISTORY_DAYS,
  MARKET_TIMEZONE, ALERT_CHECK_CRON, EOD_CRON, EXPIRY_CRON, STOCK_SYNC_CRON,
  MARKET_SESSIONS, TICK_SIZE_TABLE, BANNED_PHRASES, DISCLAIMER_LINE,
};
