const errorHandler = require('../../middlewares/errorHandler');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('errorHandler', () => {
  let res;
  let next;

  beforeEach(() => {
    res = mockRes();
    next = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  it('mengembalikan 400 untuk body JSON yang gagal di-parse', () => {
    const error = new SyntaxError('Unexpected token');
    error.type = 'entity.parse.failed';

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid update' });
  });

  it('SyntaxError internal tidak diubah menjadi 400 Invalid update', () => {
    const error = new SyntaxError('Unexpected token in JSON at position 0');

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal server error' });
    expect(res.json).not.toHaveBeenCalledWith({ message: 'Invalid update' });
  });

  it('mengembalikan 400 untuk SequelizeValidationError', () => {
    const error = { name: 'SequelizeValidationError', errors: [{ message: 'symbol tidak valid' }] };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'symbol tidak valid' });
  });

  it('mengembalikan 400 untuk BadRequest', () => {
    const error = { name: 'BadRequest', message: 'Harga 3003 tidak sesuai fraksi harga' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Harga 3003 tidak sesuai fraksi harga' });
  });

  it('mengembalikan 401 untuk Unauthorized', () => {
    const error = { name: 'Unauthorized', message: 'Invalid webhook secret' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid webhook secret' });
  });

  it('mengembalikan 403 dengan requiredTier untuk Forbidden', () => {
    const error = { name: 'Forbidden', message: 'Fitur ini hanya untuk Member', requiredTier: 'member' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Fitur ini hanya untuk Member',
      requiredTier: 'member',
    });
  });

  it('mengembalikan 404 untuk NotFound', () => {
    const error = { name: 'NotFound', message: 'Alert tidak ditemukan' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Alert tidak ditemukan' });
  });

  it('mengembalikan 429 untuk TooManyRequests', () => {
    const error = { name: 'TooManyRequests', message: 'Terlalu banyak permintaan, coba lagi sebentar' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith({ message: 'Terlalu banyak permintaan, coba lagi sebentar' });
  });

  it('mengembalikan 503 untuk MarketUnavailable dengan pesan seragam', () => {
    const error = { name: 'MarketUnavailable', message: 'provider mengembalikan 500 https://x?key=rahasia' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ message: 'Data harga sedang tidak tersedia, coba lagi sebentar' });
  });

  it('mengembalikan 500 untuk error yang tidak dikenali', () => {
    const error = { name: 'SomeRandomError', message: 'harusnya tidak muncul ke user' };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal server error' });
  });

  it('mencatat error ke console untuk debugging', () => {
    const error = { name: 'BadRequest', message: 'test' };

    errorHandler(error, {}, res, next);

    expect(console.error).toHaveBeenCalledWith({ name: 'BadRequest', message: 'test' });
  });

  it('SequelizeValidationError tanpa errors[0] tetap 400 tanpa crash', () => {
    const error = { name: 'SequelizeValidationError', errors: [] };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Validasi gagal' });
  });

  it('SequelizeUniqueConstraintError mengembalikan 400 tanpa membocorkan detail constraint', () => {
    const error = {
      name: 'SequelizeUniqueConstraintError',
      message: 'duplicate key value violates unique constraint "Users_telegramId_key"',
      errors: [{ message: 'telegramId must be unique' }],
    };

    errorHandler(error, {}, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Data sudah terdaftar' });
    expect(JSON.stringify(res.json.mock.calls)).not.toContain('Users_telegramId_key');
  });

  it('tidak menulis token Telegram atau URL bot ke log', () => {
    const token = '123456789:AA-secret-bot-token';
    const error = {
      name: 'FetchError',
      message: `request to https://api.telegram.org/bot${token}/sendMessage failed`,
    };

    errorHandler(error, {}, res, next);

    const loggedOutput = JSON.stringify(console.error.mock.calls);
    expect(loggedOutput).not.toContain(token);
    expect(loggedOutput).not.toContain('api.telegram.org');
    expect(res.status).toHaveBeenCalledWith(500);
    expect(JSON.stringify(res.json.mock.calls)).not.toContain(token);
  });

  it('tidak menulis DSN Postgres berisi password ke log', () => {
    const dsn = 'postgres://monsaham:rahasia-db@127.0.0.1:5432/monsaham_dev';
    const error = {
      name: 'SequelizeConnectionError',
      message: `connect ECONNREFUSED ${dsn}`,
    };

    errorHandler(error, {}, res, next);

    const loggedOutput = JSON.stringify(console.error.mock.calls);
    expect(loggedOutput).not.toContain('rahasia-db');
    expect(loggedOutput).not.toContain(dsn);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});
