import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import Login from '../pages/Login.jsx';
import { getAccessToken, requestOtp, setAccessToken, verifyOtp } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
  getAccessToken: vi.fn(() => null),
  setAccessToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}));

const BANNED_PHRASES = [
  'murah', 'mahal', 'diskon', 'undervalued', 'overvalued', 'cuan',
  'saatnya beli', 'saatnya jual', 'layak beli', 'layak dibeli', 'layak jual',
  'sebaiknya beli', 'sebaiknya jual', 'segera beli', 'segera jual',
  'rekomendasi', 'rekomendasikan', 'target harga', 'sinyal beli', 'sinyal jual',
  'pasti naik', 'pasti turun', 'akan naik', 'akan turun', 'berpotensi naik',
  'momen bagus', 'kesempatan emas',
];

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/overview" element={<p>Overview placeholder</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.response = { status, data: { message } };
  return error;
}

describe('Login OTP', () => {
  beforeEach(() => {
    requestOtp.mockReset();
    verifyOtp.mockReset();
    getAccessToken.mockReset();
    getAccessToken.mockReturnValue(null);
    setAccessToken.mockReset();
  });

  it('menampilkan form Telegram ID pada langkah awal', () => {
    renderLogin();

    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.getByLabelText('Telegram ID')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kirim kode OTP' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Kode OTP')).not.toBeInTheDocument();
  });

  it('menolak telegramId yang bukan angka positif tanpa memanggil API', async () => {
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '12ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    expect(await screen.findByText('Telegram ID harus berupa angka positif')).toBeInTheDocument();
    expect(requestOtp).not.toHaveBeenCalled();
  });

  it('menolak kode OTP yang bukan 6 digit tanpa memanggil verify-otp', async () => {
    requestOtp.mockResolvedValue({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    expect(await screen.findByLabelText('Kode OTP')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Kode OTP'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Kode OTP harus 6 digit')).toBeInTheDocument();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it('menjalankan alur request-otp lalu verify-otp dan pindah ke overview', async () => {
    requestOtp.mockResolvedValue({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    verifyOtp.mockResolvedValue({
      access_token: 'mock-access-token',
      user: { id: 1, telegramId: '123456789', name: 'Pengguna Mock' },
    });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    expect(await screen.findByLabelText('Kode OTP')).toBeInTheDocument();
    expect(requestOtp).toHaveBeenCalledWith('123456789');

    fireEvent.change(screen.getByLabelText('Kode OTP'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      expect(verifyOtp).toHaveBeenCalledWith('123456789', '123456');
    });
    expect(setAccessToken).toHaveBeenCalledWith('mock-access-token');
    expect(await screen.findByText('Overview placeholder')).toBeInTheDocument();
  });

  it('menampilkan state loading saat request-otp sedang berjalan', async () => {
    let resolveRequest;
    requestOtp.mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    expect(await screen.findByText('Memuat...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kirim kode OTP' })).toBeDisabled();

    resolveRequest({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    expect(await screen.findByLabelText('Kode OTP')).toBeInTheDocument();
  });

  it('menampilkan pesan error 400 dari server', async () => {
    requestOtp.mockRejectedValue(createHttpError(400, 'telegramId wajib diisi'));
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    expect(await screen.findByText('telegramId wajib diisi')).toBeInTheDocument();
  });

  it('menampilkan pesan error 401 saat kode OTP salah', async () => {
    requestOtp.mockResolvedValue({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    verifyOtp.mockRejectedValue(createHttpError(401, 'Kode OTP tidak valid'));
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));
    fireEvent.change(await screen.findByLabelText('Kode OTP'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Kode OTP tidak valid')).toBeInTheDocument();
  });

  it('menampilkan pesan error 429 saat batas percobaan OTP tercapai', async () => {
    requestOtp.mockResolvedValue({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    verifyOtp.mockRejectedValue(createHttpError(429, 'Terlalu banyak percobaan OTP. Coba lagi nanti.'));
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));
    fireEvent.change(await screen.findByLabelText('Kode OTP'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Terlalu banyak percobaan OTP. Coba lagi nanti.')).toBeInTheDocument();
  });

  it('tidak memakai frasa saran investasi pada halaman Login', () => {
    renderLogin();
    const pageText = document.body.textContent.toLowerCase();

    BANNED_PHRASES.forEach((phrase) => {
      expect(pageText).not.toContain(phrase);
    });
  });

  it('memberi maxLength 6 dan autocomplete one-time-code pada input OTP', async () => {
    requestOtp.mockResolvedValue({ message: 'Kode OTP dikirim ke Telegram', data: { telegramId: '123456789' } });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Telegram ID'), { target: { value: '123456789' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim kode OTP' }));

    const otpInput = await screen.findByLabelText('Kode OTP');
    expect(otpInput).toHaveAttribute('maxLength', '6');
    expect(otpInput).toHaveAttribute('autocomplete', 'one-time-code');
  });
});
