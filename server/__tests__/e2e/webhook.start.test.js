jest.mock('../../telegram/client', () => require('../mocks/telegramClient'));

const request = require('supertest');
const app = require('../../app');
const dateHelper = require('../../helpers/dateHelper');
const { TRIAL_DAYS, DISCLAIMER_LINE } = require('../../config/constants');
const { User } = require('../../models');
const telegramClient = require('../mocks/telegramClient');
const { resetProcessedUpdateIds } = require('../../telegram/router');
const startPayload = require('../fixtures/telegram/start.json');

// Secret dipasang test sendiri, bukan diambil dari .env, supaya hasilnya sama
// di lingkungan ber-.env maupun kosong. Nilai asli dikembalikan di afterEach.
const TEST_WEBHOOK_SECRET = 'rahasia-webhook-test';
const originalWebhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

beforeEach(() => {
  process.env.TELEGRAM_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  telegramClient.reset();
  resetProcessedUpdateIds();
});

afterEach(() => {
  if (originalWebhookSecret === undefined) {
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
  } else {
    process.env.TELEGRAM_WEBHOOK_SECRET = originalWebhookSecret;
  }
});

describe('E1: /start user baru', () => {
  beforeEach(() => {
    jest.spyOn(dateHelper, 'now').mockReturnValue(new Date('2026-09-23T03:15:00Z'));
  });

  afterEach(() => {
    dateHelper.now.mockRestore();
  });

  it('membuat User tanpa wallet/kategori, trialEndsAt +7 hari, balas 200 dengan disclaimer', async () => {
    const response = await request(app)
      .post('/webhook/telegram')
      .set('X-Telegram-Bot-Api-Secret-Token', TEST_WEBHOOK_SECRET)
      .send(startPayload);

    expect(response.status).toBe(200);

    const user = await User.findOne({ where: { telegramId: 123456789 } });
    expect(user).not.toBeNull();
    expect(user.username).toBe('budi');
    expect(user.name).toBe('Budi');
    expect(user.trialStartedAt).toEqual(new Date('2026-09-23T03:15:00Z'));

    const expectedTrialEnd = new Date('2026-09-23T03:15:00Z');
    expectedTrialEnd.setDate(expectedTrialEnd.getDate() + TRIAL_DAYS);
    expect(user.trialEndsAt).toEqual(expectedTrialEnd);

    const messages = telegramClient.getSentMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].chatId).toBe(123456789);
    expect(messages[0].text).toContain('Trial 7 hari');
    expect(messages[0].text).toContain(DISCLAIMER_LINE);
  });
});

describe('E2: /start dua kali', () => {
  it('tidak membuat User duplikat dan tidak memperpanjang trial', async () => {
    jest.spyOn(dateHelper, 'now').mockReturnValue(new Date('2026-09-23T03:15:00Z'));
    await request(app)
      .post('/webhook/telegram')
      .set('X-Telegram-Bot-Api-Secret-Token', TEST_WEBHOOK_SECRET)
      .send({ ...startPayload, update_id: 100011 });
    const first = await User.findOne({ where: { telegramId: 123456789 } });

    dateHelper.now.mockReturnValue(new Date('2026-09-24T03:15:00Z'));
    const response = await request(app)
      .post('/webhook/telegram')
      .set('X-Telegram-Bot-Api-Secret-Token', TEST_WEBHOOK_SECRET)
      .send({ ...startPayload, update_id: 100012 });

    expect(response.status).toBe(200);
    expect(await User.count()).toBe(1);
    const second = await User.findOne({ where: { telegramId: 123456789 } });
    expect(second.trialEndsAt).toEqual(first.trialEndsAt);
    expect(telegramClient.getSentMessages()).toHaveLength(2);
    dateHelper.now.mockRestore();
  });
});

describe('health', () => {
  it('GET /health membalas 200 OK', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'OK' });
  });
});
