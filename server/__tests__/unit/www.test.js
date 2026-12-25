const { validateRequiredEnv } = require('../../bin/www');

describe('bin/www validateRequiredEnv', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('melempar kalau DATABASE_URL, TELEGRAM_BOT_TOKEN, atau TELEGRAM_WEBHOOK_SECRET kosong', () => {
    process.env.NODE_ENV = 'development';
    process.env.DATABASE_URL = '';
    process.env.TELEGRAM_BOT_TOKEN = 'token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'secret';

    expect(() => validateRequiredEnv()).toThrow(/DATABASE_URL/);
  });

  it('NODE_ENV=test memakai DATABASE_URL_TEST, bukan DATABASE_URL', () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgres://localhost/dev';
    delete process.env.DATABASE_URL_TEST;
    process.env.TELEGRAM_BOT_TOKEN = 'token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'secret';

    expect(() => validateRequiredEnv()).toThrow(/DATABASE_URL_TEST/);
  });

  it('melempar kalau TELEGRAM_BOT_TOKEN atau TELEGRAM_WEBHOOK_SECRET kosong', () => {
    process.env.NODE_ENV = 'development';
    process.env.DATABASE_URL = 'postgres://localhost/dev';
    process.env.TELEGRAM_BOT_TOKEN = '';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'secret';

    expect(() => validateRequiredEnv()).toThrow(/TELEGRAM_BOT_TOKEN/);

    process.env.TELEGRAM_BOT_TOKEN = 'token';
    process.env.TELEGRAM_WEBHOOK_SECRET = '   ';
    expect(() => validateRequiredEnv()).toThrow(/TELEGRAM_WEBHOOK_SECRET/);
  });

  it('lolos kalau env wajib terisi', () => {
    process.env.NODE_ENV = 'development';
    process.env.DATABASE_URL = 'postgres://localhost/dev';
    process.env.TELEGRAM_BOT_TOKEN = 'token';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'secret';

    expect(() => validateRequiredEnv()).not.toThrow();
  });
});
