import axios from 'axios';

const MOCK_OTP_CODE = '123456';
const OTP_MAX_ATTEMPTS = 3;
const ACCESS_TOKEN_KEY = 'monsaham_access_token';
const PUBLIC_AUTH_PATHS = new Set([
  '/api/auth/request-otp',
  '/api/auth/verify-otp',
  '/api/auth/login',
]);
const mockFailedAttempts = new Map();

let accessToken = null;
let unauthorizedHandler = null;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
});

function isMockEnabled() {
  if (import.meta.env.MODE === 'test') {
    return true;
  }
  return import.meta.env.DEV && import.meta.env.VITE_USE_MOCK === 'true';
}

function readApiBaseUrl() {
  return String(import.meta.env.VITE_API_URL || '').trim();
}

function assertApiConfigured() {
  if (!readApiBaseUrl()) {
    throw createHttpError(503, 'Konfigurasi API belum tersedia.');
  }
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.response = { status, data: { message } };
  return error;
}

function isPositiveDigits(value) {
  return /^[1-9][0-9]*$/.test(String(value));
}

function readStoredAccessToken() {
  try {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  } catch (error) {
    return null;
  }
}

function writeStoredAccessToken(token) {
  try {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    if (token) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
      return;
    }
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch (error) {
    // Fallback: keep the in-memory token if sessionStorage is blocked.
  }
}

function setAccessToken(token) {
  accessToken = token || null;
  writeStoredAccessToken(accessToken);
}

function getAccessToken() {
  if (accessToken) {
    return accessToken;
  }

  const storedToken = readStoredAccessToken();
  if (storedToken) {
    accessToken = storedToken;
  }
  return accessToken;
}

function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function readRequestPathname(url) {
  try {
    return new URL(String(url || ''), 'http://localhost').pathname;
  } catch (error) {
    return '';
  }
}

function isPublicAuthUrl(url) {
  return PUBLIC_AUTH_PATHS.has(readRequestPathname(url));
}

function resetMockAuthState() {
  mockFailedAttempts.clear();
}

api.interceptors.request.use((config) => {
  if (!isMockEnabled()) {
    assertApiConfigured();
    config.baseURL = readApiBaseUrl();
  }

  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else if (config.headers) {
    delete config.headers.Authorization;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url;

    if (status === 401 && !isPublicAuthUrl(requestUrl)) {
      setAccessToken(null);
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }

    return Promise.reject(error);
  },
);

async function mockRequestOtp(telegramId) {
  if (!isPositiveDigits(telegramId)) {
    throw createHttpError(400, 'telegramId harus berupa angka positif');
  }
  if (String(telegramId) === '503') {
    throw createHttpError(503, 'Layanan sedang tidak tersedia. Coba lagi sebentar.');
  }
  return {
    message: 'Kode OTP dikirim ke Telegram',
    data: { telegramId: String(telegramId) },
  };
}

async function mockVerifyOtp(telegramId, code) {
  if (!isPositiveDigits(telegramId) || !/^[0-9]{6}$/.test(String(code))) {
    throw createHttpError(400, 'telegramId atau kode OTP tidak valid');
  }

  const failedCount = mockFailedAttempts.get(String(telegramId)) || 0;
  if (failedCount >= OTP_MAX_ATTEMPTS) {
    throw createHttpError(429, 'Terlalu banyak percobaan OTP. Coba lagi nanti.');
  }

  if (String(code) !== MOCK_OTP_CODE) {
    const nextFailedCount = failedCount + 1;
    mockFailedAttempts.set(String(telegramId), nextFailedCount);
    if (nextFailedCount >= OTP_MAX_ATTEMPTS) {
      throw createHttpError(429, 'Terlalu banyak percobaan OTP. Coba lagi nanti.');
    }
    throw createHttpError(401, 'Kode OTP tidak valid');
  }

  mockFailedAttempts.delete(String(telegramId));
  return {
    access_token: 'mock-access-token',
    user: {
      id: 1,
      telegramId: String(telegramId),
      name: 'Pengguna Mock',
    },
  };
}

async function mockGetMe() {
  return {
    message: 'OK',
    data: {
      id: 1,
      telegramId: '123456789',
      name: 'Pengguna Mock',
      tier: 'trial',
      expiresAt: '2026-12-31T00:00:00.000Z',
      activeAlerts: 0,
      alertLimit: 50,
    },
  };
}

async function requestOtp(telegramId) {
  if (isMockEnabled()) {
    return mockRequestOtp(telegramId);
  }
  assertApiConfigured();
  const response = await api.post('/api/auth/request-otp', { telegramId });
  return response.data;
}

async function verifyOtp(telegramId, code) {
  if (isMockEnabled()) {
    return mockVerifyOtp(telegramId, code);
  }
  assertApiConfigured();
  const response = await api.post('/api/auth/verify-otp', { telegramId, code });
  return response.data;
}

async function getMe() {
  if (isMockEnabled()) {
    return mockGetMe();
  }
  assertApiConfigured();
  const response = await api.get('/api/me');
  return response.data;
}

export {
  api,
  getAccessToken,
  getMe,
  requestOtp,
  resetMockAuthState,
  setAccessToken,
  setUnauthorizedHandler,
  verifyOtp,
};
export default api;
