const { User } = require('../../models');
const OnboardingService = require('../../services/onboardingService');
const { handleTelegramUpdate, resetProcessedUpdateIds } = require('../../telegram/router');

jest.mock('../../telegram/client', () => require('../mocks/telegramClient'));
const telegramClient = require('../mocks/telegramClient');

describe('OnboardingService concurrent /start', () => {
  const now = new Date('2026-09-23T03:15:00Z');
  const profile = { id: 987654321, first_name: 'Sari', username: 'sari' };

  beforeEach(() => {
    resetProcessedUpdateIds();
    telegramClient.reset();
  });

  it('dua registerNewUser bersamaan tidak membuat user duplikat dan tidak memperpanjang trial', async () => {
    const [first, second] = await Promise.all([
      OnboardingService.registerNewUser(profile, now),
      OnboardingService.registerNewUser(profile, now),
    ]);

    expect(await User.count()).toBe(1);
    expect(String(first.telegramId)).toBe(String(profile.id));
    expect(String(second.telegramId)).toBe(String(profile.id));
    expect(first.id).toBe(second.id);

    const stored = await User.findOne({ where: { telegramId: profile.id } });
    expect(stored.trialStartedAt).toEqual(now);
    const expectedEnd = new Date(now);
    expectedEnd.setDate(expectedEnd.getDate() + 7);
    expect(stored.trialEndsAt).toEqual(expectedEnd);
  });

  it('dua /start dengan update_id berbeda untuk telegramId sama tetap satu user', async () => {
    const baseMessage = {
      message_id: 1,
      from: { id: profile.id, first_name: 'Sari', username: 'sari' },
      chat: { id: profile.id, type: 'private' },
      text: '/start',
    };

    await Promise.all([
      handleTelegramUpdate({ update_id: 500001, message: baseMessage }),
      handleTelegramUpdate({ update_id: 500002, message: baseMessage }),
    ]);

    expect(await User.count()).toBe(1);
    const stored = await User.findOne({ where: { telegramId: profile.id } });
    const firstTrialEnd = stored.trialEndsAt;

    await handleTelegramUpdate({
      update_id: 500003,
      message: baseMessage,
    });

    const afterRepeat = await User.findOne({ where: { telegramId: profile.id } });
    expect(await User.count()).toBe(1);
    expect(afterRepeat.trialEndsAt).toEqual(firstTrialEnd);
  });
});
