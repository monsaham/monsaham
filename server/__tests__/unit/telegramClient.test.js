const telegramClient = require('../../telegram/client');

function restoreEnv(key, originalValue) {
  if (originalValue === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = originalValue;
  }
}

describe('telegram/client sendMessage', () => {
  const originalToken = process.env.TELEGRAM_BOT_TOKEN;
  let fetchSpy;

  beforeEach(() => {
    process.env.TELEGRAM_BOT_TOKEN = 'token-test';
    // fetch SELALU di-mock: tidak boleh ada panggilan jaringan di test
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    restoreEnv('TELEGRAM_BOT_TOKEN', originalToken);
  });

  it('memanggil endpoint sendMessage Bot API dengan POST dan body JSON', async () => {
    fetchSpy.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    await telegramClient.sendMessage(123456789, 'Halo');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, request] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.telegram.org/bottoken-test/sendMessage');
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(request.body)).toEqual({ chat_id: 123456789, text: 'Halo' });
  });

  it('menggabungkan options (mis. reply_markup) ke body', async () => {
    fetchSpy.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    const replyMarkup = { inline_keyboard: [[{ text: 'Ya', callback_data: 'yes' }]] };

    await telegramClient.sendMessage(123456789, 'Hapus alert?', { reply_markup: replyMarkup });

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body).toEqual({ chat_id: 123456789, text: 'Hapus alert?', reply_markup: replyMarkup });
  });

  it('mengembalikan isi JSON dari Telegram kalau response ok', async () => {
    const telegramResponse = { ok: true, result: { message_id: 77 } };
    fetchSpy.mockResolvedValue({ ok: true, json: async () => telegramResponse });

    const result = await telegramClient.sendMessage(123456789, 'Halo');

    expect(result).toEqual(telegramResponse);
  });

  it('melempar TelegramError kalau response tidak ok', async () => {
    fetchSpy.mockResolvedValue({ ok: false, json: async () => ({ ok: false }) });

    await expect(telegramClient.sendMessage(123456789, 'Halo')).rejects.toEqual({
      name: 'TelegramError',
      message: 'Gagal kirim pesan ke Telegram',
    });
  });

  it('token kosong atau tidak di-set → TelegramError tanpa memanggil fetch', async () => {
    restoreEnv('TELEGRAM_BOT_TOKEN', undefined);

    await expect(telegramClient.sendMessage(123456789, 'Halo')).rejects.toEqual({
      name: 'TelegramError',
      message: 'Telegram bot token is not configured',
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    process.env.TELEGRAM_BOT_TOKEN = '   ';
    await expect(telegramClient.sendMessage(123456789, 'Halo')).rejects.toEqual({
      name: 'TelegramError',
      message: 'Telegram bot token is not configured',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('mengirim AbortSignal supaya panggilan Telegram punya timeout', async () => {
    fetchSpy.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    await telegramClient.sendMessage(123456789, 'Halo');

    const request = fetchSpy.mock.calls[0][1];
    expect(request.signal).toBeInstanceOf(AbortSignal);
  });

  it('timeout AbortController melempar TelegramError tanpa membocorkan token', async () => {
    jest.useFakeTimers();
    fetchSpy.mockImplementation((url, request) => new Promise((resolve, reject) => {
      request.signal.addEventListener('abort', () => {
        const abortError = new Error(`aborted ${url}`);
        abortError.name = 'AbortError';
        reject(abortError);
      });
    }));

    const pending = telegramClient.sendMessage(123456789, 'Halo');
    jest.advanceTimersByTime(10000);

    await expect(pending).rejects.toEqual({
      name: 'TelegramError',
      message: 'Gagal kirim pesan ke Telegram',
    });
    jest.useRealTimers();
  });

  it('fetch gagal dengan URL berisi token → error yang dilempar tidak memuat token atau URL', async () => {
    const token = 'token-test';
    fetchSpy.mockRejectedValue(new Error(`request to https://api.telegram.org/bot${token}/sendMessage failed`));

    await expect(telegramClient.sendMessage(123456789, 'Halo')).rejects.toEqual({
      name: 'TelegramError',
      message: 'Gagal kirim pesan ke Telegram',
    });

    try {
      await telegramClient.sendMessage(123456789, 'Halo');
    } catch (error) {
      const serialized = JSON.stringify(error);
      expect(serialized).not.toContain(token);
      expect(serialized).not.toContain('api.telegram.org');
    }
  });
});
