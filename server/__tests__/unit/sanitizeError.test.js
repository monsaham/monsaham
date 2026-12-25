const { sanitizeErrorMessage } = require('../../helpers/sanitizeError');

describe('helpers/sanitizeError', () => {
  it('menyensor URL Bot API yang memuat token', () => {
    const token = '123456789:AA-secret-bot-token';
    const sanitized = sanitizeErrorMessage(
      `request to https://api.telegram.org/bot${token}/sendMessage failed`,
    );

    expect(sanitized).not.toContain(token);
    expect(sanitized).not.toContain('api.telegram.org');
  });

  it('pesan tanpa URL atau token dibiarkan utuh', () => {
    expect(sanitizeErrorMessage('koneksi putus')).toBe('koneksi putus');
  });

  it('nilai non-string menjadi pesan aman', () => {
    expect(sanitizeErrorMessage(undefined)).toBe('unknown error');
    expect(sanitizeErrorMessage(null)).toBe('unknown error');
  });
});
