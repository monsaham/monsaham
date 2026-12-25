// ERD.md §5: seeder hanya IHSG + 5 ticker contoh. Tidak ada harga pasar.
const SEED_ROWS = [
  { symbol: 'IHSG', name: 'Indeks Harga Saham Gabungan', isIndex: true, isActive: true },
  { symbol: 'BBCA', name: 'Bank Central Asia Tbk', isIndex: false, isActive: true },
  { symbol: 'BBRI', name: 'Bank Rakyat Indonesia (Persero) Tbk', isIndex: false, isActive: true },
  { symbol: 'TLKM', name: 'Telkom Indonesia (Persero) Tbk', isIndex: false, isActive: true },
  { symbol: 'ANTM', name: 'Aneka Tambang Tbk', isIndex: false, isActive: true },
  { symbol: 'GOTO', name: 'GoTo Gojek Tokopedia Tbk', isIndex: false, isActive: true },
];

module.exports = {
  async up(queryInterface) {
    const now = new Date('2026-09-01T00:00:00Z');
    await queryInterface.bulkInsert('Stocks', SEED_ROWS.map((row) => ({
      ...row,
      lastSyncedAt: null,
      createdAt: now,
      updatedAt: now,
    })));
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('Stocks', {
      symbol: SEED_ROWS.map((row) => row.symbol),
    });
  },
};
