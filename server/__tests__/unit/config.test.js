function loadConfigWithEnv(env) {
  const original = { ...process.env };
  Object.keys(env).forEach((key) => {
    if (env[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = env[key];
    }
  });

  let loaded;
  try {
    jest.isolateModules(() => {
      jest.doMock('dotenv', () => ({ config: () => ({}) }));
      loaded = require('../../config/config');
    });
  } finally {
    jest.dontMock('dotenv');
    process.env = original;
  }
  return loaded;
}

describe('config/config.js', () => {
  it('test memakai DATABASE_URL_TEST secara eksplisit, tanpa fallback replace _dev', () => {
    const config = loadConfigWithEnv({
      DATABASE_URL: 'postgres://localhost:5432/monsaham_dev',
      DATABASE_URL_TEST: 'postgres://localhost:5432/monsaham_test',
    });

    expect(config.test.url).toBe('postgres://localhost:5432/monsaham_test');
    expect(config.test.url).not.toBe(config.development.url);
  });

  it('DATABASE_URL_TEST kosong tidak jatuh ke DATABASE_URL atau hasil replace', () => {
    const config = loadConfigWithEnv({
      DATABASE_URL: 'postgres://user:secret@db.example:5432/monsaham_dev',
      DATABASE_URL_TEST: undefined,
    });

    expect(config.test.url).toBeUndefined();
    expect(String(config.test.url || '')).not.toContain('monsaham_dev');
    expect(String(config.test.url || '')).not.toContain('secret');
  });

  it('DATABASE_URL tanpa substring _dev tidak diubah diam-diam menjadi URL test', () => {
    const config = loadConfigWithEnv({
      DATABASE_URL: 'postgres://localhost:5432/monsaham',
      DATABASE_URL_TEST: undefined,
    });

    expect(config.test.url).toBeUndefined();
  });

  it('DATABASE_URL_TEST yang sama dengan DATABASE_URL ditolak', () => {
    const shared = 'postgres://localhost:5432/monsaham_dev';
    const config = loadConfigWithEnv({
      DATABASE_URL: shared,
      DATABASE_URL_TEST: shared,
    });

    expect(config.test.url).toBeUndefined();
  });

  it('staging memakai DATABASE_URL seperti production, bukan fallback test', () => {
    const config = loadConfigWithEnv({
      DATABASE_URL: 'postgres://localhost:5432/monsaham_staging',
      DATABASE_URL_TEST: 'postgres://localhost:5432/monsaham_test',
    });

    expect(config.staging).toBeDefined();
    expect(config.staging.url).toBe('postgres://localhost:5432/monsaham_staging');
  });
});
