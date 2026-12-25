const { TRIAL_DAYS, DISCLAIMER_LINE } = require('../config/constants');

function welcomeMessage(name) {
  const greeting = name ? `Halo ${name}! 👋` : 'Halo! 👋';
  return [
    greeting,
    'Selamat datang di Mon Saham — pengingat harga saham via Telegram.',
    `✅ Trial ${TRIAL_DAYS} hari aktif — semua fitur terbuka sampai trial selesai.`,
    '',
    'Contoh: ketik `BBCA` untuk lihat harga, atau `BBCA <= 3000` untuk bikin alert.',
    'Ketik /bantuan untuk daftar perintah lengkap.',
    '',
    DISCLAIMER_LINE,
  ].join('\n');
}

module.exports = { welcomeMessage };
