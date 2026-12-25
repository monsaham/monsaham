// telegram/client.js — SATU-SATUNYA file yang memanggil Bot API.
// Token ada di URL, jadi error yang dilempar tidak boleh memuat URL atau token.

const TELEGRAM_CALL_TIMEOUT_MS = 10000;

function isTokenConfigured(token) {
  return typeof token === 'string' && token.trim() !== '';
}

function telegramError(message) {
  return { name: 'TelegramError', message };
}

async function sendMessage(chatId, text, options = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!isTokenConfigured(token)) {
    throw telegramError('Telegram bot token is not configured');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_CALL_TIMEOUT_MS);

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, ...options }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw telegramError('Gagal kirim pesan ke Telegram');
    }
    return response.json();
  } catch (error) {
    if (error && error.name === 'TelegramError') {
      throw error;
    }
    throw telegramError('Gagal kirim pesan ke Telegram');
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { sendMessage };
