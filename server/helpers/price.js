// helpers/price.js
//
// Fungsi murni untuk harga integer rupiah dan persentase integer basis poin.
// Dilarang parseFloat / pecahan biner untuk harga (AGENTS.md §1b no. 5).

const { TICK_SIZE_TABLE } = require('../config/constants');

const MAX_PRICE_TEXT_LENGTH = 32;
const RIBU = 1000;
const BPS_SCALE = 10000;
const BPS_PER_TENTH_PERCENT = 10;
const MINUS_SIGN = '−';

function isAllDigits(text) {
  if (text.length === 0) {
    return false;
  }
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 48 || code > 57) {
      return false;
    }
  }
  return true;
}

function digitsToInt(digits) {
  const value = Number(digits);
  if (!Number.isSafeInteger(value)) {
    return null;
  }
  return value;
}

function splitNumberParts(raw) {
  const hasDot = raw.includes('.');
  const hasComma = raw.includes(',');
  if (hasDot && hasComma) {
    return null;
  }

  const separator = hasDot ? '.' : (hasComma ? ',' : null);
  if (!separator) {
    if (!isAllDigits(raw)) {
      return null;
    }
    return { whole: raw, frac: '' };
  }

  const parts = raw.split(separator);
  if (parts.some((part) => !isAllDigits(part))) {
    return null;
  }

  const isThousandGrouped = parts.length >= 2
    && parts[0].length <= 3
    && parts.slice(1).every((part) => part.length === 3);
  if (isThousandGrouped) {
    return { whole: parts.join(''), frac: '' };
  }

  if (parts.length === 2) {
    return { whole: parts[0], frac: parts[1] };
  }

  return null;
}

function applyMultiplier(parts, multiplier) {
  if (parts.frac === '') {
    const whole = digitsToInt(parts.whole);
    if (whole === null) {
      return null;
    }
    const scaled = whole * multiplier;
    if (!Number.isSafeInteger(scaled)) {
      return null;
    }
    return scaled;
  }

  // Pecahan hanya sah bersama rb/ribu/k, dan hasil akhirnya wajib integer.
  if (multiplier === 1) {
    return null;
  }

  const scale = 10 ** parts.frac.length;
  const whole = digitsToInt(parts.whole);
  const frac = digitsToInt(parts.frac);
  if (!Number.isSafeInteger(scale) || whole === null || frac === null) {
    return null;
  }

  const numerator = (whole * scale + frac) * multiplier;
  if (!Number.isSafeInteger(numerator) || numerator % scale !== 0) {
    return null;
  }
  return numerator / scale;
}

function stripRibuSuffix(normalized) {
  if (normalized.endsWith('ribu')) {
    return { body: normalized.slice(0, -4).trim(), multiplier: RIBU };
  }
  if (normalized.endsWith('rb')) {
    return { body: normalized.slice(0, -2).trim(), multiplier: RIBU };
  }
  if (normalized.endsWith('k')) {
    return { body: normalized.slice(0, -1).trim(), multiplier: RIBU };
  }
  return { body: normalized, multiplier: 1 };
}

function parsePrice(text) {
  if (typeof text !== 'string') {
    return null;
  }

  const trimmed = text.trim();
  if (trimmed === '' || trimmed.length > MAX_PRICE_TEXT_LENGTH) {
    return null;
  }

  let normalized = trimmed.toLowerCase();
  if (normalized.startsWith('rp')) {
    normalized = normalized.slice(2).trim();
  }
  if (normalized.startsWith('-')) {
    return null;
  }

  const { body, multiplier } = stripRibuSuffix(normalized);
  if (body === '') {
    return null;
  }

  const parts = splitNumberParts(body);
  if (!parts) {
    return null;
  }

  const price = applyMultiplier(parts, multiplier);
  if (price === null || price <= 0) {
    return null;
  }
  return price;
}

function tickSizeFor(price) {
  if (!Number.isInteger(price) || price <= 0) {
    return null;
  }

  const row = TICK_SIZE_TABLE.find((tier) => price < tier.below);
  if (!row) {
    return null;
  }
  return row.tick;
}

function isValidTick(price) {
  const tick = tickSizeFor(price);
  return tick !== null && price % tick === 0;
}

function toBps(delta, reference) {
  if (!Number.isInteger(delta) || !Number.isInteger(reference) || reference <= 0) {
    return null;
  }
  return Math.round((delta * BPS_SCALE) / reference);
}

function formatRupiah(price) {
  if (!Number.isInteger(price)) {
    return null;
  }
  return `Rp ${price.toLocaleString('id-ID')}`;
}

function formatBps(bps) {
  if (!Number.isInteger(bps)) {
    return null;
  }

  const tenths = Math.round(Math.abs(bps) / BPS_PER_TENTH_PERCENT);
  const whole = Math.trunc(tenths / 10);
  const decimal = tenths % 10;
  const sign = bps < 0 && tenths > 0 ? MINUS_SIGN : '';
  return `${sign}${whole},${decimal}%`;
}

module.exports = {
  parsePrice,
  formatRupiah,
  tickSizeFor,
  isValidTick,
  toBps,
  formatBps,
};
