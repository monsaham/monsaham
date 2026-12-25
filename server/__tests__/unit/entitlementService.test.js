const EntitlementService = require('../../services/entitlementService');
const { FREE_ALERT_LIMIT, MEMBER_ALERT_LIMIT } = require('../../config/constants');

describe('entitlementService', () => {
  const now = new Date('2026-09-23T03:15:00Z');

  describe('resolve', () => {
    it('mengembalikan member kalau ada subscription aktif dan belum expired', () => {
      const user = { trialEndsAt: new Date('2026-09-20T00:00:00Z') };
      const subscription = { status: 'active', expiresAt: new Date('2026-10-01T00:00:00Z') };

      expect(EntitlementService.resolve(user, subscription, now)).toBe('member');
    });

    it('mengembalikan member walaupun trial masih berjalan, kalau subscription aktif', () => {
      const user = { trialEndsAt: new Date('2026-10-01T00:00:00Z') };
      const subscription = { status: 'active', expiresAt: new Date('2026-10-10T00:00:00Z') };

      expect(EntitlementService.resolve(user, subscription, now)).toBe('member');
    });

    it('mengembalikan trial kalau tidak ada subscription aktif tapi trial belum lewat', () => {
      const user = { trialEndsAt: new Date('2026-09-30T00:00:00Z') };

      expect(EntitlementService.resolve(user, null, now)).toBe('trial');
    });

    it('mengembalikan free kalau trial sudah lewat dan tidak ada subscription aktif', () => {
      const user = { trialEndsAt: new Date('2026-09-20T00:00:00Z') };

      expect(EntitlementService.resolve(user, null, now)).toBe('free');
    });

    it('mengembalikan free kalau subscription ada tapi statusnya bukan active', () => {
      const user = { trialEndsAt: new Date('2026-09-20T00:00:00Z') };
      const subscription = { status: 'expired', expiresAt: new Date('2026-10-01T00:00:00Z') };

      expect(EntitlementService.resolve(user, subscription, now)).toBe('free');
    });

    it('mengembalikan free kalau subscription active tapi expiresAt sudah lewat', () => {
      const user = { trialEndsAt: new Date('2026-09-20T00:00:00Z') };
      const subscription = { status: 'active', expiresAt: new Date('2026-09-22T00:00:00Z') };

      expect(EntitlementService.resolve(user, subscription, now)).toBe('free');
    });

    it('mengembalikan free kalau trialEndsAt persis sama dengan now', () => {
      const user = { trialEndsAt: now };

      expect(EntitlementService.resolve(user, null, now)).toBe('free');
    });
  });

  describe('can', () => {
    it('trial bisa alert.percent dan alert.context', () => {
      expect(EntitlementService.can('trial', 'alert.percent')).toBe(true);
      expect(EntitlementService.can('trial', 'alert.context')).toBe(true);
    });

    it('member bisa summary.daily dan dashboard.read', () => {
      expect(EntitlementService.can('member', 'summary.daily')).toBe(true);
      expect(EntitlementService.can('member', 'dashboard.read')).toBe(true);
    });

    it('free TIDAK bisa alert.percent, alert.context, summary.daily, dashboard.read', () => {
      expect(EntitlementService.can('free', 'alert.percent')).toBe(false);
      expect(EntitlementService.can('free', 'alert.context')).toBe(false);
      expect(EntitlementService.can('free', 'summary.daily')).toBe(false);
      expect(EntitlementService.can('free', 'dashboard.read')).toBe(false);
    });

    it('free bisa quote.read dan alert.price', () => {
      expect(EntitlementService.can('free', 'quote.read')).toBe(true);
      expect(EntitlementService.can('free', 'alert.price')).toBe(true);
    });

    it('capability yang tidak dikenal mengembalikan false untuk semua tier', () => {
      expect(EntitlementService.can('free', 'alert.unknown')).toBe(false);
      expect(EntitlementService.can('trial', 'alert.unknown')).toBe(false);
      expect(EntitlementService.can('member', 'alert.unknown')).toBe(false);
    });

    it.each(['expired', 'Member', 'typo', '', 'unknown'])(
      'tier tidak dikenal %j mengembalikan false tanpa melempar',
      (tier) => {
        expect(EntitlementService.can(tier, 'quote.read')).toBe(false);
        expect(EntitlementService.can(tier, 'alert.context')).toBe(false);
      },
    );

    it.each([null, undefined])('tier %j mengembalikan false tanpa melempar', (tier) => {
      expect(EntitlementService.can(tier, 'quote.read')).toBe(false);
    });

    it.each(['toString', 'constructor', '__proto__'])(
      'kunci prototype %j gagal-tertutup tanpa TypeError',
      (tier) => {
        expect(EntitlementService.can(tier, 'quote.read')).toBe(false);
        expect(EntitlementService.can(tier, 'alert.context')).toBe(false);
      },
    );
  });

  describe('maxActiveAlerts', () => {
    it('mengembalikan FREE_ALERT_LIMIT untuk tier free', () => {
      expect(EntitlementService.maxActiveAlerts('free')).toBe(FREE_ALERT_LIMIT);
    });

    it('mengembalikan MEMBER_ALERT_LIMIT untuk tier trial dan member', () => {
      expect(EntitlementService.maxActiveAlerts('trial')).toBe(MEMBER_ALERT_LIMIT);
      expect(EntitlementService.maxActiveAlerts('member')).toBe(MEMBER_ALERT_LIMIT);
    });

    it.each(['expired', 'Member', 'typo', '', 'unknown'])(
      'tier tidak dikenal %j gagal-tertutup dengan kuota 0',
      (tier) => {
        expect(EntitlementService.maxActiveAlerts(tier)).toBe(0);
      },
    );

    it.each([null, undefined])('tier %j gagal-tertutup dengan kuota 0', (tier) => {
      expect(EntitlementService.maxActiveAlerts(tier)).toBe(0);
    });

    it.each(['toString', 'constructor', '__proto__'])(
      'kunci prototype %j gagal-tertutup dengan kuota 0',
      (tier) => {
        expect(EntitlementService.maxActiveAlerts(tier)).toBe(0);
      },
    );
  });
});
