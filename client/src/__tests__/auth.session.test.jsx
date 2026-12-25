import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import api, {
  getAccessToken,
  getMe,
  resetMockAuthState,
  setAccessToken,
} from '../services/api.js';

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function stubProductionEnv({ apiUrl = 'http://localhost:3000' } = {}) {
  vi.stubEnv('MODE', 'production');
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_API_URL', apiUrl);
}

function createAxiosResponse(config, status, data) {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
  };
}

function rejectAxios(config, status, data) {
  const error = new Error(data.message || 'Request failed');
  error.config = config;
  error.response = { status, data, config, headers: {} };
  error.isAxiosError = true;
  return Promise.reject(error);
}

describe('sesi auth, 401, dan login OTP', () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    resetMockAuthState();
    setAccessToken(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  it('menyimpan hanya JWT ke sessionStorage setelah verifyOtp sukses', async () => {
    const localSetItem = vi.spyOn(window.localStorage, 'setItem');
    renderApp('/login');

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));
    fireEvent.change(await screen.findByLabelText('Kode OTP'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(getAccessToken()).toBe('mock-access-token');
    expect(sessionStorage.getItem('monsaham_access_token')).toBe('mock-access-token');
    expect(sessionStorage.getItem('tier')).toBeNull();
    expect(sessionStorage.getItem('user')).toBeNull();
    expect(localStorage.getItem('monsaham_access_token')).toBeNull();
    expect(localSetItem).not.toHaveBeenCalled();
  });

  it('401 pada request terautentikasi menghapus token dan mengalihkan ke /login', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    api.defaults.adapter = async (config) => rejectAxios(config, 401, { message: 'Token tidak valid' });

    renderApp('/overview');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();

    await act(async () => {
      await expect(getMe()).rejects.toMatchObject({
        response: { status: 401, data: { message: 'Token tidak valid' } },
      });
    });

    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('monsaham_access_token')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('401 pada /api/alerts?next=/api/auth/login tetap menghapus token dan redirect', async () => {
    stubProductionEnv();
    setAccessToken('session-token');
    api.defaults.adapter = async (config) => rejectAxios(config, 401, { message: 'Token tidak valid' });

    renderApp('/overview');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();

    await act(async () => {
      await expect(api.get('/api/alerts?next=/api/auth/login')).rejects.toMatchObject({
        response: { status: 401, data: { message: 'Token tidak valid' } },
      });
    });

    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('monsaham_access_token')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('401 verifyOtp menampilkan Kode OTP tidak valid di /login tanpa loop redirect', async () => {
    stubProductionEnv();
    api.defaults.adapter = async (config) => {
      if (String(config.url).includes('/api/auth/request-otp')) {
        return createAxiosResponse(config, 200, {
          message: 'Kode OTP dikirim ke Telegram',
          data: { telegramId: '123456789' },
        });
      }
      return rejectAxios(config, 401, { message: 'Kode OTP tidak valid' });
    };

    renderApp('/login');

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));
    fireEvent.change(await screen.findByLabelText('Kode OTP'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Kode OTP tidak valid')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.getByLabelText('Kode OTP')).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();

    await waitFor(() => {
      expect(screen.getByText('Kode OTP tidak valid')).toBeInTheDocument();
    });
  });
});
