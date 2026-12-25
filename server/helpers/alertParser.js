// helpers/alertParser.js
//
// Regex/token deterministik: teks user → perintah. Fungsi murni, tanpa DB,
// jaringan, AI, atau jam. Dipakai semua tier (SPEC.md §5 no. 8).

const { parsePrice } = require('./price');

const MAX_PARSE_LENGTH = 280;
const MAX_PERCENT_BPS = 100000;
// Pola tetap, tanpa nested quantifier. Input sudah dibatasi MAX_PARSE_LENGTH.
const TICKER_PATTERN = /^[a-z]{4}$/;
const DIGITS_PATTERN = /^\d+$/;
const WHITESPACE_PATTERN = /\s+/;

const FILLER_WORDS = new Set([
  'kabarin', 'kabari', 'kasih', 'tau', 'tahu', 'tolong', 'dong', 'ya', 'yah',
  'kalau', 'kalo', 'jika', 'bila', 'saat', 'ketika', 'harga', 'saham',
  'cek', 'lihat', 'info', 'alert', 'ingatkan', 'aku', 'saya', 'rp', 'di',
  'ke', 'yang', 'bulan', 'lalu', 'hari',
]);

const ADVICE_WORDS = new Set([
  'beli', 'jual', 'bagus', 'baguskah', 'rekomendasi', 'rekomendasikan',
  'murah', 'mahal', 'sinyal', 'layak', 'cuan', 'undervalued', 'overvalued',
  'dibeli', 'dijual', 'buy', 'sell',
]);

const BELOW_WORDS = new Set(['<=', '<', 'bawah', 'dibawah']);
const ABOVE_WORDS = new Set(['>=', '>', 'atas', 'diatas']);
const PRICE_SKIP_WORDS = new Set([
  ...BELOW_WORDS, ...ABOVE_WORDS, 'turun', 'naik', 'rata2', '%', 'persen',
]);

const RESERVED_WORDS = new Set([
  ...FILLER_WORDS, ...ADVICE_WORDS, ...PRICE_SKIP_WORDS,
  'ribu', 'rb', 'dibawah', 'diatas',
]);
const RIBU_SUFFIXES = new Set(['rb', 'ribu', 'k']);
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/g;

function unknown() {
  return { intent: 'unknown' };
}

function createAlert(symbol, type, targetPrice, targetPctBps) {
  return { intent: 'create_alert', symbol, type, targetPrice, targetPctBps };
}

function isAsciiLetter(char) {
  const code = char.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTicker(token) {
  return TICKER_PATTERN.test(token) && !RESERVED_WORDS.has(token);
}

function isAllDigits(text) {
  return DIGITS_PATTERN.test(text);
}

function padOperator(text, operator, replacement) {
  return text.split(operator).join(replacement);
}

function keepParserChar(char) {
  return isAsciiLetter(char)
    || (char >= '0' && char <= '9')
    || char === ' '
    || char === '.'
    || char === ','
    || char === '%'
    || char === '<'
    || char === '>'
    || char === '='
    || char === '-';
}

function normalize(text) {
  let value = text.trim().toLowerCase();
  // Buang kontrol dulu supaya input user tidak menabrak placeholder operator.
  value = value.replace(CONTROL_CHAR_PATTERN, ' ');
  value = value.split('rata-rata').join('rata2');
  value = value.split('rata rata').join('rata2');
  // Placeholder dulu supaya '<' tidak memecah '<=' yang sudah dipisah.
  value = padOperator(value, '≤', ' \u0001 ');
  value = padOperator(value, '≥', ' \u0002 ');
  value = padOperator(value, '<=', ' \u0001 ');
  value = padOperator(value, '>=', ' \u0002 ');
  value = padOperator(value, '<', ' < ');
  value = padOperator(value, '>', ' > ');
  value = padOperator(value, '\u0001', ' <= ');
  value = padOperator(value, '\u0002', ' >= ');

  let cleaned = '';
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    cleaned += keepParserChar(char) ? char : ' ';
  }
  return cleaned;
}

function tokenize(text) {
  return normalize(text).trim().split(WHITESPACE_PATTERN).filter((token) => token !== '');
}

function percentTextToBps(raw) {
  const hasDot = raw.includes('.');
  const hasComma = raw.includes(',');
  if ((hasDot && hasComma) || raw.startsWith('-')) {
    return null;
  }

  const separator = hasDot ? '.' : (hasComma ? ',' : null);
  let wholeText = raw;
  let fracText = '';
  if (separator) {
    const parts = raw.split(separator);
    if (parts.length !== 2) {
      return null;
    }
    wholeText = parts[0];
    fracText = parts[1];
  }
  if (!isAllDigits(wholeText) || (fracText !== '' && !isAllDigits(fracText))) {
    return null;
  }

  const whole = Number(wholeText);
  let fracBps = 0;
  if (fracText.length > 0 && fracText.length <= 2) {
    fracBps = Number(fracText.padEnd(2, '0'));
  } else if (fracText.length > 2) {
    fracBps = Number(fracText.slice(0, 2));
    if (Number(fracText[2]) >= 5) {
      fracBps += 1;
    }
  }

  const bps = whole * 100 + fracBps;
  if (!Number.isSafeInteger(bps) || bps <= 0 || bps > MAX_PERCENT_BPS) {
    return null;
  }
  return bps;
}

function readPercentBps(tokens) {
  if (tokens.length === 1 && tokens[0].endsWith('%')) {
    return percentTextToBps(tokens[0].slice(0, -1));
  }
  if (tokens.length === 2 && (tokens[1] === '%' || tokens[1] === 'persen')) {
    return percentTextToBps(tokens[0]);
  }
  return null;
}

function readTargetPrice(tokens) {
  const priceTokens = tokens.filter((token) => !PRICE_SKIP_WORDS.has(token));
  if (priceTokens.length === 1) {
    return parsePrice(priceTokens[0]);
  }
  if (priceTokens.length === 2 && RIBU_SUFFIXES.has(priceTokens[1])) {
    return parsePrice(`${priceTokens[0]}${priceTokens[1]}`);
  }
  return null;
}

function parse(text) {
  if (typeof text !== 'string' || text.length > MAX_PARSE_LENGTH) {
    return unknown();
  }

  const trimmed = text.trim();
  if (trimmed === '' || trimmed.startsWith('/')) {
    return unknown();
  }

  const tokens = tokenize(trimmed);
  if (tokens.length === 0) {
    return unknown();
  }
  if (tokens.some((token) => ADVICE_WORDS.has(token))) {
    return { intent: 'advice_request' };
  }

  const tickers = tokens.filter(isTicker);
  if (tickers.length !== 1) {
    return unknown();
  }

  const symbol = tickers[0].toUpperCase();
  const rest = tokens.filter((token) => token !== tickers[0] && !FILLER_WORDS.has(token));
  if (rest.length === 0) {
    return { intent: 'quote', symbol };
  }

  const hasAvg = rest.includes('rata2');
  const belowCount = rest.filter((token) => BELOW_WORDS.has(token)).length;
  const aboveCount = rest.filter((token) => ABOVE_WORDS.has(token)).length;
  if (belowCount > 1 || aboveCount > 1) {
    return unknown();
  }
  const hasBelow = belowCount === 1;
  const hasAbove = aboveCount === 1;
  if (hasAvg && hasBelow && !hasAbove) {
    const avgRest = rest.filter((token) => token !== 'rata2' && !BELOW_WORDS.has(token));
    if (avgRest.length === 0 || (avgRest.length === 1 && avgRest[0] === '30')) {
      return createAlert(symbol, 'below_avg_30d', null, null);
    }
    return unknown();
  }

  const hasDrop = rest.includes('turun');
  const hasRise = rest.includes('naik');
  if (hasDrop !== hasRise) {
    const pctTokens = rest.filter((token) => token !== 'turun' && token !== 'naik');
    const targetPctBps = readPercentBps(pctTokens);
    if (targetPctBps === null) {
      return unknown();
    }
    return createAlert(symbol, hasDrop ? 'pct_drop' : 'pct_rise', null, targetPctBps);
  }

  if (hasDrop || hasRise || hasAvg) {
    return unknown();
  }

  const targetPrice = readTargetPrice(rest);
  if (targetPrice === null) {
    return unknown();
  }
  if (hasBelow && !hasAbove) {
    return createAlert(symbol, 'price_below', targetPrice, null);
  }
  if (hasAbove && !hasBelow) {
    return createAlert(symbol, 'price_above', targetPrice, null);
  }
  if (!hasBelow && !hasAbove && rest.every((token) => !PRICE_SKIP_WORDS.has(token))) {
    return createAlert(symbol, 'price_auto', targetPrice, null);
  }
  return unknown();
}

module.exports = { parse };
