const { TRIAL_DAYS } = require('../config/constants');
const { sequelize, User } = require('../models');

class OnboardingService {
  // now: Date — diterima sebagai parameter, bukan new Date() di dalam.
  //
  // User dibuat dalam satu transaksi supaya tidak pernah ada user setengah
  // jadi yang ditemukan /start berikutnya lalu tidak didaftarkan ulang.
  static async registerNewUser(telegramProfile, now) {
    const trialEndsAt = new Date(now);
    trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

    return sequelize.transaction(async (transaction) => {
      return User.create({
        telegramId: telegramProfile.id,
        username: telegramProfile.username || null,
        name: [telegramProfile.first_name, telegramProfile.last_name].filter(Boolean).join(' ') || null,
        trialStartedAt: now,
        trialEndsAt,
        timezone: 'Asia/Jakarta',
      }, { transaction });
    });
  }

  static async findByTelegramId(telegramId) {
    return User.findOne({ where: { telegramId } });
  }
}

module.exports = OnboardingService;
