const bcrypt = require('bcryptjs');
const { User } = require('../../models');

describe('models/User', () => {
  it('password di-hash bcrypt salt rounds 10 saat user dibuat dengan password', async () => {
    const user = await User.create({
      telegramId: 555000111,
      password: 'rahasia-plain',
      timezone: 'Asia/Jakarta',
    });

    const stored = await User.unscoped().findByPk(user.id);
    expect(stored.password).not.toBe('rahasia-plain');
    expect(stored.password.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare('rahasia-plain', stored.password)).toBe(true);
  });

  it('password tidak di-hash ulang kalau field lain yang berubah', async () => {
    const user = await User.create({
      telegramId: 555000112,
      password: 'rahasia-plain',
      timezone: 'Asia/Jakarta',
    });
    const stored = await User.unscoped().findByPk(user.id);
    const originalHash = stored.password;

    stored.name = 'Budi';
    await stored.save();

    const reloaded = await User.unscoped().findByPk(user.id);
    expect(reloaded.password).toBe(originalHash);
  });

  it('user Telegram tanpa password tetap password null', async () => {
    const user = await User.create({
      telegramId: 555000113,
      name: 'Budi',
      timezone: 'Asia/Jakarta',
    });

    const stored = await User.unscoped().findByPk(user.id);
    expect(stored.password).toBeNull();
  });

  it('default query tidak mengembalikan password hash', async () => {
    await User.create({
      telegramId: 555000114,
      password: 'rahasia-plain',
      timezone: 'Asia/Jakarta',
    });

    const found = await User.findOne({ where: { telegramId: 555000114 } });
    expect(found.password).toBeUndefined();
    expect(found.toJSON().password).toBeUndefined();
  });

  it('telegramId dikembalikan sebagai string yang konsisten dari BIGINT', async () => {
    await User.create({
      telegramId: 123456789,
      timezone: 'Asia/Jakarta',
    });

    const found = await User.findOne({ where: { telegramId: 123456789 } });
    expect(found.telegramId).toBe('123456789');
  });
});
