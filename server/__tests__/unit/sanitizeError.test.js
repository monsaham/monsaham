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

  it('menyensor DSN postgres:// yang memuat kredensial', () => {
    const dsn = 'postgres://monsaham:rahasia-db@127.0.0.1:5432/monsaham_dev';
    const sanitized = sanitizeErrorMessage(`SequelizeConnectionError: connect ${dsn} failed`);

    expect(sanitized).not.toContain('rahasia-db');
    expect(sanitized).not.toContain(dsn);
    expect(sanitized).not.toContain('postgres://');
  });

  it('menyensor DSN postgresql:// yang memuat kredensial', () => {
    const dsn = 'postgresql://monsaham:rahasia-db@db.internal:5432/monsaham';
    const sanitized = sanitizeErrorMessage(`could not connect to ${dsn}`);

    expect(sanitized).not.toContain('rahasia-db');
    expect(sanitized).not.toContain(dsn);
    expect(sanitized).not.toContain('postgresql://');
  });
});
