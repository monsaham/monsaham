const {
  MARKET_SESSIONS,
  DATA_DELAY_MINUTES,
  MARKET_TIMEZONE,
} = require('../config/constants');
const marketHolidays = require('../config/marketHolidays');

const TRADE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function throwBadRequest(message) {
  throw { name: 'BadRequest', message };
}

function assertValidDate(value, fieldName) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throwBadRequest(`${fieldName} wajib berupa Date yang valid`);
  }
}

function formatWibDate(now) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: MARKET_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function wibMinutesOfDay(now) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: MARKET_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour').value);
  const minute = Number(parts.find((part) => part.type === 'minute').value);
  return hour * 60 + minute;
}

function parseClockMinutes(hhmm) {
  const [hourText, minuteText] = hhmm.split(':');
  return Number(hourText) * 60 + Number(minuteText);
}

function isRealTradeDate(tradeDate) {
  if (typeof tradeDate !== 'string' || !TRADE_DATE_PATTERN.test(tradeDate)) {
    return false;
  }
  const [year, month, day] = tradeDate.split('-').map((part) => Number(part));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year
    && utc.getUTCMonth() === month - 1
    && utc.getUTCDate() === day;
}

function normalizeTradeDate(date) {
  if (date instanceof Date) {
    assertValidDate(date, 'date');
    return formatWibDate(date);
  }
  if (isRealTradeDate(date)) {
    return date;
  }
  throwBadRequest('date wajib berupa Date valid atau string YYYY-MM-DD');
}

function weekdayOfTradeDate(tradeDate) {
  const [year, month, day] = tradeDate.split('-').map((part) => Number(part));
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function sessionsFor(tradeDate) {
  if (weekdayOfTradeDate(tradeDate) === 5) {
    return MARKET_SESSIONS.friday;
  }
  return MARKET_SESSIONS.mondayToThursday;
}

function isForceOpen() {
  return process.env.MARKET_FORCE_OPEN === 'true' && process.env.NODE_ENV !== 'production';
}

function isWithinExtendedSession(now, tradeDate) {
  const current = wibMinutesOfDay(now);
  return sessionsFor(tradeDate).some((session) => {
    const start = parseClockMinutes(session.start);
    const end = parseClockMinutes(session.end) + DATA_DELAY_MINUTES;
    return current >= start && current <= end;
  });
}

class MarketCalendar {
  static tradeDateOf(now) {
    assertValidDate(now, 'now');
    return formatWibDate(now);
  }

  static isTradingDay(date) {
    const tradeDate = normalizeTradeDate(date);
    const weekday = weekdayOfTradeDate(tradeDate);
    if (weekday === 0 || weekday === 6) {
      return false;
    }
    if (marketHolidays.includes(tradeDate)) {
      return false;
    }
    return true;
  }

  static isInSession(now) {
    assertValidDate(now, 'now');
    if (isForceOpen()) {
      return true;
    }

    const tradeDate = MarketCalendar.tradeDateOf(now);
    if (!MarketCalendar.isTradingDay(tradeDate)) {
      return false;
    }
    return isWithinExtendedSession(now, tradeDate);
  }
}

module.exports = MarketCalendar;
