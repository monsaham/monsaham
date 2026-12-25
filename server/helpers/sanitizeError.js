// helpers/sanitizeError.js
//
// Pesan error dari fetch/provider bisa memuat URL Bot API beserta token.
// Helper ini hanya untuk log dan tidak pernah dipakai sebagai response ke user.

function sanitizeErrorMessage(message) {
  if (typeof message !== 'string' || message === '') {
    return 'unknown error';
  }

  return message
    .replace(/https?:\/\/[^\s]+/gi, '[redacted-url]')
    .replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot[redacted]');
}

module.exports = { sanitizeErrorMessage };
