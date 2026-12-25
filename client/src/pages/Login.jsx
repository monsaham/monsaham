import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { requestOtp, verifyOtp } from '../services/api.js';

function isPositiveDigits(value) {
  return /^[1-9][0-9]*$/.test(value);
}

function readErrorMessage(error) {
  return error.response?.data?.message || 'Gagal memproses permintaan. Coba lagi.';
}

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState('telegram');
  const [telegramId, setTelegramId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleRequestOtp(event) {
    event.preventDefault();
    if (!isPositiveDigits(telegramId)) {
      setErrorMessage('Telegram ID harus berupa angka positif');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      await requestOtp(telegramId);
      setStep('otp');
    } catch (error) {
      setErrorMessage(readErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    if (!/^[0-9]{6}$/.test(otpCode)) {
      setErrorMessage('Kode OTP harus 6 digit');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await verifyOtp(telegramId, otpCode);
      login(result.access_token, result.user);
      navigate('/overview');
    } catch (error) {
      setErrorMessage(readErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="login-page">
      <h1>Masuk ke dashboard</h1>
      <p>Masukkan Telegram ID. Kode 6 digit akan dikirim ke Telegram.</p>

      {step === 'telegram' ? (
        <form onSubmit={handleRequestOtp}>
          <label htmlFor="telegramId">Telegram ID</label>
          <input
            id="telegramId"
            name="telegramId"
            inputMode="numeric"
            value={telegramId}
            onChange={(event) => setTelegramId(event.target.value.trim())}
            disabled={isLoading}
          />
          <button type="submit" disabled={isLoading}>Kirim kode OTP</button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp}>
          <label htmlFor="otpCode">Kode OTP</label>
          <input
            id="otpCode"
            name="otpCode"
            inputMode="numeric"
            maxLength={6}
            autoComplete="one-time-code"
            value={otpCode}
            onChange={(event) => setOtpCode(event.target.value.trim())}
            disabled={isLoading}
          />
          <button type="submit" disabled={isLoading}>Masuk</button>
        </form>
      )}

      {isLoading ? <p>Memuat...</p> : null}
      {errorMessage ? <p className="error">{errorMessage}</p> : null}
    </main>
  );
}

export default Login;
