jest.mock('../../services/onboardingService');
jest.mock('../../telegram/client', () => require('../mocks/telegramClient'));

const dateHelper = require('../../helpers/dateHelper');
const OnboardingService = require('../../services/onboardingService');
const telegramClient = require('../mocks/telegramClient');
const { handleTelegramUpdate, resetProcessedUpdateIds } = require('../../telegram/router');

const startUpdate = {
  update_id: 400001,
  message: {
    message_id: 1,
    from: { id: 123456789, first_name: 'Budi' },
    chat: { id: 123456789, type: 'private' },
    text: '/start',
  },
};

describe('telegram/router handleTelegramUpdate', () => {
  beforeEach(() => {
    resetProcessedUpdateIds();
    telegramClient.reset();
    OnboardingService.findByTelegramId.mockReset();
    OnboardingService.registerNewUser.mockReset();
    OnboardingService.findByTelegramId.mockResolvedValue({ id: 1, telegramId: '123456789' });
    jest.spyOn(dateHelper, 'now').mockReturnValue(new Date('2026-09-23T03:15:00Z'));
  });

  afterEach(() => {
    dateHelper.now.mockRestore();
  });

  it('update null, non-object, atau tanpa update_id diabaikan tanpa melempar', async () => {
    await expect(handleTelegramUpdate(null)).resolves.toBeUndefined();
    await expect(handleTelegramUpdate(undefined)).resolves.toBeUndefined();
    await expect(handleTelegramUpdate('bukan-object')).resolves.toBeUndefined();
    await expect(handleTelegramUpdate([])).resolves.toBeUndefined();
    await expect(handleTelegramUpdate({ message: startUpdate.message })).resolves.toBeUndefined();
    await expect(handleTelegramUpdate({ update_id: '100', message: startUpdate.message })).resolves.toBeUndefined();

    expect(OnboardingService.findByTelegramId).not.toHaveBeenCalled();
    expect(telegramClient.getSentMessages()).toHaveLength(0);
  });

  it('update_id yang sama tidak diproses dua kali setelah sukses', async () => {
    await handleTelegramUpdate(startUpdate);
    await handleTelegramUpdate(startUpdate);

    expect(telegramClient.getSentMessages()).toHaveLength(1);
  });

  it('kegagalan sementara tidak menandai update_id, jadi retry Telegram tetap diproses', async () => {
    OnboardingService.findByTelegramId
      .mockRejectedValueOnce({ name: 'DatabaseError', message: 'koneksi putus' })
      .mockResolvedValueOnce({ id: 1, telegramId: '123456789' });

    await expect(handleTelegramUpdate(startUpdate)).rejects.toEqual({
      name: 'DatabaseError',
      message: 'koneksi putus',
    });
    expect(telegramClient.getSentMessages()).toHaveLength(0);

    await handleTelegramUpdate(startUpdate);

    expect(telegramClient.getSentMessages()).toHaveLength(1);
  });

  it('update_id yang sedang diproses tidak dijalankan paralel untuk retry yang sama', async () => {
    let releaseFind;
    OnboardingService.findByTelegramId.mockImplementation(
      () => new Promise((resolve) => {
        releaseFind = resolve;
      }),
    );

    const first = handleTelegramUpdate(startUpdate);
    await Promise.resolve();
    const second = handleTelegramUpdate(startUpdate);

    releaseFind({ id: 1, telegramId: '123456789' });
    await Promise.all([first, second]);

    expect(OnboardingService.findByTelegramId).toHaveBeenCalledTimes(1);
    expect(telegramClient.getSentMessages()).toHaveLength(1);
  });

  it('resetProcessedUpdateIds mengosongkan cache supaya test terisolasi', async () => {
    await handleTelegramUpdate(startUpdate);
    resetProcessedUpdateIds();
    await handleTelegramUpdate(startUpdate);

    expect(telegramClient.getSentMessages()).toHaveLength(2);
  });

  it('update tanpa message ditandai selesai tanpa memanggil onboarding', async () => {
    await handleTelegramUpdate({ update_id: 400099 });
    await handleTelegramUpdate({ update_id: 400099 });

    expect(OnboardingService.findByTelegramId).not.toHaveBeenCalled();
    expect(telegramClient.getSentMessages()).toHaveLength(0);
  });

  it('update_id yang sudah lewat TTL boleh diproses lagi', async () => {
    await handleTelegramUpdate(startUpdate);
    dateHelper.now.mockReturnValue(new Date('2026-09-25T03:15:00Z'));

    await handleTelegramUpdate(startUpdate);

    expect(telegramClient.getSentMessages()).toHaveLength(2);
  });

  it('message tanpa chat atau chat.id ditandai selesai tanpa melempar', async () => {
    const missingChat = {
      update_id: 400201,
      message: {
        message_id: 2,
        from: { id: 123456789, first_name: 'Budi' },
        text: '/start',
      },
    };
    const missingChatId = {
      update_id: 400202,
      message: {
        message_id: 3,
        from: { id: 123456789, first_name: 'Budi' },
        chat: { type: 'private' },
        text: '/start',
      },
    };

    await expect(handleTelegramUpdate(missingChat)).resolves.toBeUndefined();
    await expect(handleTelegramUpdate(missingChatId)).resolves.toBeUndefined();
    await expect(handleTelegramUpdate(missingChat)).resolves.toBeUndefined();

    expect(OnboardingService.findByTelegramId).not.toHaveBeenCalled();
    expect(telegramClient.getSentMessages()).toHaveLength(0);
  });
});
