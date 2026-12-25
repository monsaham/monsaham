function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function hasValidQuote(quote) {
  return Boolean(quote) && isPositiveInteger(quote.lastPrice);
}

class AlertRules {
  static isHit(alert, quote, avg30) {
    if (!alert || !hasValidQuote(quote)) {
      return false;
    }

    const lastPrice = quote.lastPrice;

    if (alert.type === 'price_below' || alert.type === 'pct_drop') {
      return isPositiveInteger(alert.targetPrice) && lastPrice <= alert.targetPrice;
    }

    if (alert.type === 'price_above' || alert.type === 'pct_rise') {
      return isPositiveInteger(alert.targetPrice) && lastPrice >= alert.targetPrice;
    }

    if (alert.type === 'below_avg_30d') {
      return isPositiveInteger(avg30) && lastPrice < avg30;
    }

    return false;
  }
}

module.exports = AlertRules;
