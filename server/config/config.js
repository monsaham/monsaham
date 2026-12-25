require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const base = {
  dialect: 'postgres',
  logging: false,
};

function readDatabaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value;
}

function readTestDatabaseUrl() {
  const testUrl = readDatabaseUrl(process.env.DATABASE_URL_TEST);
  const primaryUrl = readDatabaseUrl(process.env.DATABASE_URL);

  // Jangan pernah jatuh ke DATABASE_URL atau hasil replace('_dev', '_test'):
  // setup test men-TRUNCATE "Users", jadi salah DB = data development terhapus.
  if (!testUrl) {
    return undefined;
  }
  if (primaryUrl && testUrl === primaryUrl) {
    return undefined;
  }
  return testUrl;
}

module.exports = {
  development: {
    ...base,
    url: readDatabaseUrl(process.env.DATABASE_URL),
  },
  test: {
    ...base,
    url: readTestDatabaseUrl(),
  },
  staging: {
    ...base,
    url: readDatabaseUrl(process.env.DATABASE_URL),
  },
  production: {
    ...base,
    url: readDatabaseUrl(process.env.DATABASE_URL),
  },
};
