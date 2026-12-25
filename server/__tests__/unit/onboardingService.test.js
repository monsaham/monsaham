const { User } = require('../../models');
const OnboardingService = require('../../services/onboardingService');

describe('onboardingService.registerNewUser race', () => {
  const now = new Date('2026-09-23T03:15:00Z');
  const profile = { id: 42, first_name: 'Sari', username: 'sari' };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('unique constraint pada telegramId mengembalikan user yang sudah ada tanpa membuat trial baru', async () => {
    const existing = { id: 7, telegramId: '42', trialEndsAt: new Date('2026-09-30T03:15:00Z') };
    const uniqueError = { name: 'SequelizeUniqueConstraintError', message: 'telegramId must be unique' };
    jest.spyOn(User, 'findOrCreate').mockRejectedValue(uniqueError);
    jest.spyOn(User, 'findOne').mockResolvedValue(existing);

    const result = await OnboardingService.registerNewUser(profile, now);

    expect(result).toBe(existing);
    expect(User.findOne).toHaveBeenCalledWith({ where: { telegramId: 42 } });
  });

  it('unique constraint tanpa user yang bisa dibaca dilempar ulang', async () => {
    const uniqueError = { name: 'SequelizeUniqueConstraintError', message: 'telegramId must be unique' };
    jest.spyOn(User, 'findOrCreate').mockRejectedValue(uniqueError);
    jest.spyOn(User, 'findOne').mockResolvedValue(null);

    await expect(OnboardingService.registerNewUser(profile, now)).rejects.toBe(uniqueError);
  });
});
