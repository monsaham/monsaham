const {
  parsePrice,
  formatRupiah,
  tickSizeFor,
  isValidTick,
  toBps,
  formatBps,
} = require('../../helpers/price');

describe('helpers/price parsePrice', () => {
  it.each([
    ['3000', 3000],
    ['3.000', 3000],
    ['3,000', 3000],
    ['3rb', 3000],
    ['3RB', 3000],
    ['3ribu', 3000],
    ['3 ribu', 3000],
    ['3k', 3000],
    ['3K', 3000],
    ['4rb', 4000],
    ['3,5rb', 3500],
    ['3.5rb', 3500],
    ['0,5rb', 500],
    ['1,25rb', 1250],
    ['Rp 3.000', 3000],
    ['rp3000', 3000],
    ['  3000  ', 3000],
    ['1.250', 1250],
    ['10.000', 10000],
    ['1.234.567', 1234567],
    ['199', 199],
    ['5000', 5000],
  ])('"%s" → %s (integer rupiah)', (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });

  it.each([
    [''],
    ['   '],
    ['abc'],
    ['3000.50'],
    ['3000.00'],
    ['3.5'],
    ['3,5'],
    ['3.00'],
    ['0'],
    ['-3000'],
    ['3,000.5'],
    ['1,2555rb'],
    ['12.34.567'],
    ['3rbxx'],
    ['rb'],
    ['ribu'],
    ['k'],
    ['rp'],
    ['3.'],
    ['.5rb'],
    ['3.0a0'],
    ['3,5,0rb'],
    ['9999999999999999'],
    ['9007199254741rb'],
    ['1,1234567890123456rb'],
    [null],
    [undefined],
    [3000],
    [{}],
  ])('input tidak sah %j → null', (input) => {
    expect(parsePrice(input)).toBeNull();
  });

  it('menolak string sangat panjang tanpa menggantung', () => {
    const startedAt = Date.now();
    expect(parsePrice(`3${'0'.repeat(5000)}`)).toBeNull();
    expect(Date.now() - startedAt).toBeLessThan(100);
  });
});

describe('helpers/price tickSizeFor dan isValidTick', () => {
  it.each([
    [1, 1],
    [199, 1],
    [200, 2],
    [499, 2],
    [500, 5],
    [1995, 5],
    [2000, 10],
    [4990, 10],
    [5000, 25],
    [10000, 25],
  ])('tickSizeFor(%s) → %s (batas TICK_SIZE_TABLE)', (price, tick) => {
    expect(tickSizeFor(price)).toBe(tick);
  });

  it.each([
    [0],
    [-10],
    [3000.5],
    [null],
    [undefined],
    ['3000'],
  ])('tickSizeFor(%j) → null untuk harga tidak sah', (price) => {
    expect(tickSizeFor(price)).toBeNull();
  });

  it('tickSizeFor mengembalikan null kalau tidak ada baris tabel yang cocok', () => {
    let isolatedTickSizeFor;
    jest.isolateModules(() => {
      jest.doMock('../../config/constants', () => ({
        ...jest.requireActual('../../config/constants'),
        TICK_SIZE_TABLE: [{ below: 200, tick: 1 }],
      }));
      isolatedTickSizeFor = require('../../helpers/price').tickSizeFor;
    });

    expect(isolatedTickSizeFor(500)).toBeNull();
    jest.dontMock('../../config/constants');
  });

  it.each([
    [199, true],
    [200, true],
    [201, false],
    [202, true],
    [498, true],
    [499, false],
    [500, true],
    [503, false],
    [505, true],
    [1995, true],
    [1996, false],
    [2000, true],
    [2005, false],
    [2010, true],
    [4990, true],
    [4995, false],
    [5000, true],
    [5010, false],
    [5025, true],
    [3000, true],
    [3003, false],
    [0, false],
    [-10, false],
    [3000.5, false],
  ])('isValidTick(%s) → %s', (price, expected) => {
    expect(isValidTick(price)).toBe(expected);
  });
});

describe('helpers/price toBps', () => {
  it('toBps(-110, 3100) → -355 (STYLE.md §5)', () => {
    expect(toBps(-110, 3100)).toBe(-355);
  });

  it('toBps membulatkan ke integer basis poin terdekat', () => {
    expect(toBps(110, 3100)).toBe(355);
    expect(toBps(0, 3100)).toBe(0);
    expect(toBps(-258, 3100)).toBe(-832);
  });

  it.each([
    [10, 0],
    [10, -1],
    [1.5, 3100],
    [10, 3100.5],
    [null, 3100],
  ])('toBps(%j, %j) → null untuk input tidak sah', (delta, reference) => {
    expect(toBps(delta, reference)).toBeNull();
  });
});

describe('helpers/price formatRupiah dan formatBps', () => {
  it('formatRupiah memakai pemisah ribuan id-ID', () => {
    expect(formatRupiah(3000)).toBe('Rp 3.000');
    expect(formatRupiah(2990)).toBe('Rp 2.990');
    expect(formatRupiah(50)).toBe('Rp 50');
    expect(formatRupiah(1234567)).toBe('Rp 1.234.567');
  });

  it('formatRupiah menolak non-integer', () => {
    expect(formatRupiah(3000.5)).toBeNull();
    expect(formatRupiah(null)).toBeNull();
  });

  it('formatBps membulatkan ke 1 desimal dan memakai koma', () => {
    expect(formatBps(-830)).toBe('−8,3%');
    expect(formatBps(40)).toBe('0,4%');
    expect(formatBps(-390)).toBe('−3,9%');
    expect(formatBps(0)).toBe('0,0%');
    expect(formatBps(1000)).toBe('10,0%');
    expect(formatBps(5)).toBe('0,1%');
    expect(formatBps(-5)).toBe('−0,1%');
    expect(formatBps(-1)).toBe('0,0%');
  });

  it('formatBps menolak non-integer', () => {
    expect(formatBps(8.3)).toBeNull();
    expect(formatBps(null)).toBeNull();
  });
});
