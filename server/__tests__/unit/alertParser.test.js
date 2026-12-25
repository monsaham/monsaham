const { parse } = require('../../helpers/alertParser');
const cases = require('../fixtures/parsing/alertParser.cases.json');

describe('helpers/alertParser parse', () => {
  it('memuat minimal 60 kasus fixture parsing', () => {
    expect(cases.length).toBeGreaterThanOrEqual(60);
  });

  it.each(cases)('$id: $input', ({ input, expected }) => {
    expect(parse(input)).toEqual(expected);
  });

  it('input non-string menjadi unknown', () => {
    expect(parse(null)).toEqual({ intent: 'unknown' });
    expect(parse(undefined)).toEqual({ intent: 'unknown' });
    expect(parse(3000)).toEqual({ intent: 'unknown' });
  });

  it('price_auto hanya muncul di output parser, bukan tipe DB lain', () => {
    const result = parse('bbca 3000');
    expect(result.type).toBe('price_auto');
    expect(result.intent).toBe('create_alert');
  });

  it('input sangat panjang selesai cepat dan unknown (batas ReDoS)', () => {
    const startedAt = Date.now();
    expect(parse('a'.repeat(10000))).toEqual({ intent: 'unknown' });
    expect(parse(`kabarin${' '.repeat(8000)}bbca`)).toEqual({ intent: 'unknown' });
    expect(parse(`${'bbca '.repeat(2000)}3000`)).toEqual({ intent: 'unknown' });
    expect(Date.now() - startedAt).toBeLessThan(100);
  });

  it('pola hampir-cocok berulang tidak menggantung parser', () => {
    const startedAt = Date.now();
    const pathological = `${'kabarin '.repeat(40)}bbca ${'3'.repeat(40)}`;
    expect(parse(pathological).intent).toBe('unknown');
    expect(parse(`bbca ${'<='.repeat(80)} 3000`).intent).toBe('unknown');
    expect(Date.now() - startedAt).toBeLessThan(100);
  });

  it('karakter kontrol \\u0001 tidak disuntik menjadi operator <=', () => {
    expect(parse('bbca \u0001 3000')).toEqual({
      intent: 'create_alert',
      symbol: 'BBCA',
      type: 'price_auto',
      targetPrice: 3000,
      targetPctBps: null,
    });
  });

  it('karakter kontrol \\u0002 tidak disuntik menjadi operator >=', () => {
    expect(parse('bbca \u0002 3000')).toEqual({
      intent: 'create_alert',
      symbol: 'BBCA',
      type: 'price_auto',
      targetPrice: 3000,
      targetPctBps: null,
    });
  });
});
