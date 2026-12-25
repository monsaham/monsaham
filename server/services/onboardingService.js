const { TRIAL_DAYS } = require('../config/constants');
const { sequelize, User } = require('../models');

class OnboardingService {
  // now: Date — diterima sebagai parameter, bukan new Date() di dalam.
  //
  // User dibuat dalam satu transaksi supaya tidak pernah ada user setengah
  // jadi yang ditemukan /start berikutnya lalu tidak didaftarkan ulang.
  // Race dua /start bersamaan ditangani lewat unique telegramId: pemenang
  // insert, yang kalah membaca user yang sudah ada tanpa memperpanjang trial.
  static async registerNewUser(telegramProfile, now) {
    const trialEndsAt = new Date(now);
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

    try {
      return await sequelize.transaction(async (transaction) => {
        const [user] = await User.findOrCreate({
          where: { telegramId: telegramProfile.id },
          defaults: {
            telegramId: telegramProfile.id,
            username: telegramProfile.username || null,
            name: [telegramProfile.first_name, telegramProfile.last_name].filter(Boolean).join(' ') || null,
            trialStartedAt: now,
            trialEndsAt,
            timezone: 'Asia/Jakarta',
          },
          transaction,
        });
        return user;
      });
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        const existing = await User.findOne({ where: { telegramId: telegramProfile.id } });
        if (existing) {
          return existing;
        }
      }
      throw error;
    }
  }

  static async findByTelegramId(telegramId) {
    return User.findOne({ where: { telegramId } });
  }
}

module.exports = OnboardingService;
