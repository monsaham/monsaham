import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, { requestOtp, resetMockAuthState, verifyOtp } from '../services/api.js';

describe('api.js mock dan VITE_API_URL', () => {
  beforeEach(() => {
    resetMockAuthState();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mengatur baseURL Axios dari VITE_API_URL', () => {
    expect(import.meta.env.VITE_API_URL).toBe('http://localhost:3000');
    expect(api.defaults.baseURL).toBe('http://localhost:3000');
  });

  it('requestOtp mock mengembalikan kontrak { message, data } tanpa jaringan', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post');

    const result = await requestOtp('123456789');

    expect(result).toEqual({
      message: 'Kode OTP dikirim ke Telegram',
      data: { telegramId: '123456789' },
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('verifyOtp mock mengembalikan { access_token, user } tanpa jaringan', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post');

    await requestOtp('123456789');
    const result = await verifyOtp('123456789', '123456');

    expect(result.access_token).toBe('mock-access-token');
    expect(result.user).toEqual({
      id: 1,
      telegramId: '123456789',
      name: 'Pengguna Mock',
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('requestOtp mock menolak telegramId tidak valid dengan error 400 { message }', async () => {
    await expect(requestOtp('abc')).rejects.toMatchObject({
      response: { status: 400, data: { message: 'telegramId harus berupa angka positif' } },
    });
  });

  it('verifyOtp mock menolak kode salah dengan error 401 { message }', async () => {
    await requestOtp('123456789');

    await expect(verifyOtp('123456789', '000000')).rejects.toMatchObject({
      response: { status: 401, data: { message: 'Kode OTP tidak valid' } },
    });
  });

  it('verifyOtp mock mengembalikan 429 setelah 3 kode salah', async () => {
    await requestOtp('123456789');

    await expect(verifyOtp('123456789', '000000')).rejects.toMatchObject({
      response: { status: 401 },
    });
    await expect(verifyOtp('123456789', '000000')).rejects.toMatchObject({
      response: { status: 401 },
    });
    await expect(verifyOtp('123456789', '000000')).rejects.toMatchObject({
      response: { status: 429, data: { message: 'Terlalu banyak percobaan OTP. Coba lagi nanti.' } },
    });
  });

  it('requestOtp mock dapat mengembalikan 503 { message }', async () => {
    await expect(requestOtp('503')).rejects.toMatchObject({
      response: {
        status: 503,
        data: { message: 'Layanan sedang tidak tersedia. Coba lagi sebentar.' },
      },
    });
  });
});

describe('api.js production fail-closed dan mock terbatas', () => {
  beforeEach(() => {
    resetMockAuthState();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubProductionEnv({ apiUrl = '', useMock } = {}) {
    vi.stubEnv('MODE', 'production');
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_URL', apiUrl);
    if (useMock !== undefined) {
      vi.stubEnv('VITE_USE_MOCK', useMock);
    }
  }

  it('requestOtp production tanpa VITE_API_URL gagal 503 tanpa jaringan atau mock', async () => {
    stubProductionEnv({ apiUrl: '' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post');

    expect(import.meta.env.MODE).toBe('production');
    expect(import.meta.env.DEV).toBe(false);

    await expect(requestOtp('123456789')).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('verifyOtp production tanpa VITE_API_URL gagal 503 tanpa jaringan atau mock', async () => {
    stubProductionEnv({ apiUrl: '' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post');

    await expect(verifyOtp('123456789', '123456')).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('production dengan VITE_USE_MOCK true dan VITE_API_URL kosong tetap gagal 503', async () => {
    stubProductionEnv({ apiUrl: '', useMock: 'true' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post');

    await expect(requestOtp('123456789')).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    await expect(verifyOtp('123456789', '123456')).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('production dengan VITE_API_URL terisi memanggil api.post, bukan mock', async () => {
    stubProductionEnv({ apiUrl: 'http://localhost:3000' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const postSpy = vi.spyOn(api, 'post')
      .mockResolvedValueOnce({
        data: { message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } },
      })
      .mockResolvedValueOnce({
        data: {
          access_token: 'server-access-token',
          user: { id: 1, telegramId: '123456789', name: 'Pengguna Server' },
        },
      });

    const requestResult = await requestOtp('123456789');
    const verifyResult = await verifyOtp('123456789', '123456');

    expect(postSpy).toHaveBeenNthCalledWith(1, '/api/auth/request-otp', { telegramId: '123456789' });
    expect(postSpy).toHaveBeenNthCalledWith(2, '/api/auth/verify-otp', { telegramId: '123456789', code: '123456' });
    expect(requestResult.data.telegramId).toBe('123456789');
    expect(verifyResult.access_token).toBe('server-access-token');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('DEV true dan VITE_USE_MOCK true mengizinkan mock tanpa api.post', async () => {
    vi.stubEnv('MODE', 'development');
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_USE_MOCK', 'true');
    const postSpy = vi.spyOn(api, 'post');

    expect(import.meta.env.DEV).toBe(true);

    const result = await requestOtp('123456789');

    expect(result).toEqual({
      message: 'Kode OTP dikirim ke Telegram',
      data: { telegramId: '123456789' },
    });
    expect(postSpy).not.toHaveBeenCalled();
  });
});
