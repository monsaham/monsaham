const { FREE_ALERT_LIMIT, MEMBER_ALERT_LIMIT } = require('../config/constants');

const CAPABILITIES = {
  trial: ['quote.read', 'alert.price', 'alert.percent', 'alert.average', 'alert.context', 'summary.daily', 'dashboard.read'],
  member: ['quote.read', 'alert.price', 'alert.percent', 'alert.average', 'alert.context', 'summary.daily', 'dashboard.read'],
  free: ['quote.read', 'alert.price'],
};

class EntitlementService {
  // now: Date — diterima sebagai parameter, bukan new Date() di dalam.
  static resolve(user, activeSubscription, now) {
    if (activeSubscription && activeSubscription.status === 'active' && activeSubscription.expiresAt > now) {
      return 'member';
    }
    if (user.trialEndsAt && now < user.trialEndsAt) {
      return 'trial';
    }
    return 'free';
  }

  static can(tier, capability) {
    return CAPABILITIES[tier].includes(capability);
  }

  static maxActiveAlerts(tier) {
    if (tier === 'free') {
      return FREE_ALERT_LIMIT;
    }
    return MEMBER_ALERT_LIMIT;
  }
}

module.exports = EntitlementService;
