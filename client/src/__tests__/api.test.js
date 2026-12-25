import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, {
  getAccessToken,
  getMe,
  requestOtp,
  resetMockAuthState,
  setAccessToken,
  setUnauthorizedHandler,
  verifyOtp,
} from '../services/api.js';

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

describe('api.js auth interceptor, getMe, 401, dan 403', () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    resetMockAuthState();
    setAccessToken(null);
    setUnauthorizedHandler(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setAccessToken(null);
    setUnauthorizedHandler(null);
  });

  function stubProductionEnv({ apiUrl = 'http://localhost:3000' } = {}) {
    vi.stubEnv('MODE', 'production');
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_API_URL', apiUrl);
  }

  function stubAdapter(handler) {
    api.defaults.adapter = async (config) => handler(config);
  }

  function axiosOk(config, data) {
    return {
      data,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    };
  }

  function axiosFail(config, status, data) {
    const error = new Error(data.message || 'Request failed');
    error.config = config;
    error.response = { status, data, config, headers: {} };
    error.isAxiosError = true;
    return Promise.reject(error);
  }

  it('getMe mock mengembalikan profil + tier tanpa jaringan', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const getSpy = vi.spyOn(api, 'get');

    const result = await getMe();

    expect(result.data).toMatchObject({
      id: 1,
      telegramId: '123456789',
      name: 'Pengguna Mock',
      tier: 'trial',
      activeAlerts: 0,
      alertLimit: 50,
    });
    expect(result.data).toHaveProperty('expiresAt');
    expect(getSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('getMe production tanpa VITE_API_URL gagal 503 tanpa jaringan', async () => {
    stubProductionEnv({ apiUrl: '' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const getSpy = vi.spyOn(api, 'get');

    await expect(getMe()).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(getSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('getMe production dengan VITE_API_URL whitespace gagal 503', async () => {
    stubProductionEnv({ apiUrl: '   ' });
    const getSpy = vi.spyOn(api, 'get');

    await expect(getMe()).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('interceptor menolak request saat mock mati dan VITE_API_URL kosong', async () => {
    stubProductionEnv({ apiUrl: '' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    await expect(api.get('/api/me')).rejects.toMatchObject({
      response: { status: 503, data: { message: 'Konfigurasi API belum tersedia.' } },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('interceptor memasang Authorization Bearer saat token ada', async () => {
    stubProductionEnv({ apiUrl: 'http://api.example.test' });
    setAccessToken('session-token');
    let capturedConfig;
    stubAdapter(async (config) => {
      capturedConfig = config;
      return axiosOk(config, { message: 'OK', data: { id: 1 } });
    });

    await getMe();

    expect(capturedConfig.headers.Authorization).toBe('Bearer session-token');
    expect(capturedConfig.baseURL).toBe('http://api.example.test');
  });

  it('interceptor tidak memasang Authorization saat tidak ada token', async () => {
    stubProductionEnv({ apiUrl: 'http://api.example.test' });
    let capturedConfig;
    stubAdapter(async (config) => {
      capturedConfig = config;
      return axiosOk(config, {
        message: 'Kode OTP dikirim ke Telegram',
        data: { telegramId: '123456789' },
      });
    });

    await requestOtp('123456789');

    expect(capturedConfig.headers.Authorization).toBeUndefined();
  });

  it('getMe production memanggil GET /api/me tanpa jaringan sungguhan', async () => {
    stubProductionEnv({ apiUrl: 'http://localhost:3000' });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    stubAdapter(async (config) => axiosOk(config, {
      message: 'OK',
      data: {
        id: 1,
        telegramId: '123456789',
        name: 'Pengguna Server',
        tier: 'member',
        expiresAt: '2026-12-31T00:00:00.000Z',
        activeAlerts: 2,
        alertLimit: 50,
      },
    }));

    const result = await getMe();

    expect(result.data.tier).toBe('member');
    expect(result.data.alertLimit).toBe(50);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('401 pada request terautentikasi menghapus token dan memanggil handler', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    const unauthorizedHandler = vi.fn();
    setUnauthorizedHandler(unauthorizedHandler);
    stubAdapter(async (config) => axiosFail(config, 401, { message: 'Token tidak valid' }));

    await expect(getMe()).rejects.toMatchObject({
      response: { status: 401, data: { message: 'Token tidak valid' } },
    });
    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('monsaham_access_token')).toBeNull();
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1);
  });

  it('401 pada URL ber-query /api/alerts?next=/api/auth/login tetap menghapus token', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    const unauthorizedHandler = vi.fn();
    setUnauthorizedHandler(unauthorizedHandler);
    stubAdapter(async (config) => axiosFail(config, 401, { message: 'Token tidak valid' }));

    await expect(api.get('/api/alerts?next=/api/auth/login')).rejects.toMatchObject({
      response: { status: 401, data: { message: 'Token tidak valid' } },
    });
    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('monsaham_access_token')).toBeNull();
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1);
  });

  it('401 verifyOtp tidak menghapus sesi dan tidak memanggil handler unauthorized', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    const unauthorizedHandler = vi.fn();
    setUnauthorizedHandler(unauthorizedHandler);
    stubAdapter(async (config) => axiosFail(config, 401, { message: 'Kode OTP tidak valid' }));

    await expect(verifyOtp('123456789', '000000')).rejects.toMatchObject({
      response: { status: 401, data: { message: 'Kode OTP tidak valid' } },
    });
    expect(getAccessToken()).toBe('session-token');
    expect(unauthorizedHandler).not.toHaveBeenCalled();
  });

  it('403 meneruskan { message, requiredTier } tanpa mengubah error', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    stubAdapter(async (config) => axiosFail(config, 403, {
      message: 'Alert persen hanya untuk Member',
      requiredTier: 'member',
    }));

    await expect(api.get('/api/alerts')).rejects.toMatchObject({
      response: {
        status: 403,
        data: {
          message: 'Alert persen hanya untuk Member',
          requiredTier: 'member',
        },
      },
    });
    expect(getAccessToken()).toBe('session-token');
  });

  it('setAccessToken menulis JWT hanya ke sessionStorage', () => {
    const localSetItem = vi.spyOn(window.localStorage, 'setItem');

    setAccessToken('session-token');

    expect(getAccessToken()).toBe('session-token');
    expect(sessionStorage.getItem('monsaham_access_token')).toBe('session-token');
    expect(sessionStorage.getItem('tier')).toBeNull();
    expect(localStorage.getItem('monsaham_access_token')).toBeNull();
    expect(localSetItem).not.toHaveBeenCalled();
  });

  it('getAccessToken hydrate dari sessionStorage saat memori kosong', () => {
    sessionStorage.setItem('monsaham_access_token', 'stored-token');

    expect(getAccessToken()).toBe('stored-token');
  });

  it('setAccessToken tetap di memori jika sessionStorage melempar error', () => {
    vi.spyOn(window.sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('sessionStorage blocked');
    });
    vi.spyOn(window.sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('sessionStorage blocked');
    });
    vi.spyOn(window.sessionStorage, 'removeItem').mockImplementation(() => {
      throw new Error('sessionStorage blocked');
    });

    expect(() => setAccessToken('session-token')).not.toThrow();
    expect(getAccessToken()).toBe('session-token');
    expect(() => setAccessToken(null)).not.toThrow();
    expect(getAccessToken()).toBeNull();
  });
});

