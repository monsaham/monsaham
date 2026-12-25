// helpers/sanitizeError.js
//
// Pesan error dari fetch/provider/Sequelize bisa memuat URL Bot API, token,
// atau DSN Postgres berisi password. Helper ini hanya untuk log.

function sanitizeErrorMessage(message) {
  if (typeof message !== 'string' || message === '') {
    return 'unknown error';
  }

  return message
    .replace(/https?:\/\/[^\s]+/gi, '[redacted-url]')
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[redacted-dsn]')
    .replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[redacted]');
}

module.exports = { sanitizeErrorMessage };
