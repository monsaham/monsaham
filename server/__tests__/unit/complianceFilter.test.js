const ComplianceFilter = require('../../ai/complianceFilter');
const { BANNED_PHRASES } = require('../../config/constants');

describe('complianceFilter.isClean', () => {
  it.each(BANNED_PHRASES)('menolak frasa terlarang utuh: %s', (phrase) => {
    expect(ComplianceFilter.isClean(`Konteks: ${phrase} hari ini.`)).toBe(false);
  });

  it.each(BANNED_PHRASES)('tidak peka huruf besar-kecil: %s', (phrase) => {
    expect(ComplianceFilter.isClean(phrase.toUpperCase())).toBe(false);
  });

  it.each([
    'murah!',
    '(murah)',
    'murah.',
    '"cuan"',
    'buy,',
    'saatnya beli!',
    'target harga:',
  ])('batas tanda baca tetap dianggap frasa utuh: %s', (text) => {
    expect(ComplianceFilter.isClean(text)).toBe(false);
  });

  it.each([
    'buyer menunggu antrean',
    'buying volume naik',
    'selloff terjadi sore ini',
    'termurah dalam 5 hari',
    'kemahalan relatif terhadap kemarin',
    'rekomendatif bukan kata utuh',
    'pembelian asing tercatat',
    'Harga BBCA Rp 2.990, turun 8,3% dalam 5 hari bursa.',
    'ℹ️ Pengingat harga, bukan saran investasi.',
  ])('substring yang bukan kata/frasa utuh tetap lolos: %s', (text) => {
    expect(ComplianceFilter.isClean(text)).toBe(true);
  });

  it('teks kosong dianggap bersih', () => {
    expect(ComplianceFilter.isClean('')).toBe(true);
  });

  it.each([null, undefined, 3000, { text: 'murah' }, ['murah']])(
    'input non-string %j gagal-tertutup (tidak bersih)',
    (text) => {
      expect(ComplianceFilter.isClean(text)).toBe(false);
    },
  );

  it('frasa di awal dan di akhir teks tetap terdeteksi', () => {
    expect(ComplianceFilter.isClean('murah hari ini')).toBe(false);
    expect(ComplianceFilter.isClean('hari ini murah')).toBe(false);
  });

  it('kemunculan di dalam kata tidak menutupi kemunculan kata utuh berikutnya', () => {
    expect(ComplianceFilter.isClean('buyer bilang buy')).toBe(false);
  });

  it('input panjang selesai cepat tanpa catastrophic backtracking', () => {
    const text = `${'a'.repeat(20000)} aman ${'b'.repeat(20000)}`;
    const startedAt = Date.now();

    expect(ComplianceFilter.isClean(text)).toBe(true);
    expect(ComplianceFilter.isClean(`${text} buy`)).toBe(false);
    expect(Date.now() - startedAt).toBeLessThan(250);
  });
});
