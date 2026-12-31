import { isCalendarDate } from './dates.js';
import { timesShares, toCents } from './money.js';

/** @typedef {Record<string, string>} Errors Messages keyed by field name. */

const MAX_SHARES = 1e7;
const MAX_PRICE = 1e6;
const MAX_AMOUNT = 1e12;

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @param {string} message
 */
function checkNumber(value, min, max, message) {
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < min) return message;
  return value > max ? 'This is larger than Harvest can model.' : '';
}

/**
 * @param {import('./types.js').Scenario} scenario
 * @returns {Errors} Empty when the scenario can be calculated.
 */
export function validate(scenario) {
  const { lot } = scenario;
  const notNegative = 'Enter zero or more.';
  /** @type {Errors} */
  const errors = {
    shares: checkNumber(lot.shares, 0.000001, MAX_SHARES, 'Enter more than zero shares.'),
    sharesToSell: checkNumber(
      scenario.sharesToSell,
      0.000001,
      MAX_SHARES,
      'Enter more than zero shares.',
    ),
    adjustedBasisPerShare: checkNumber(lot.adjustedBasisPerShare, 0, MAX_PRICE, notNegative),
    currentPrice: checkNumber(lot.currentPrice, 0, MAX_PRICE, notNegative),
    sellingCosts: checkNumber(scenario.sellingCosts, 0, MAX_AMOUNT, notNegative),
    priorShortLoss: checkNumber(scenario.priorShortLoss, 0, MAX_AMOUNT, notNegative),
    priorLongLoss: checkNumber(scenario.priorLongLoss, 0, MAX_AMOUNT, notNegative),
    otherShortNet: checkNumber(
      scenario.otherShortNet,
      -MAX_AMOUNT,
      MAX_AMOUNT,
      'This is larger than Harvest can model.',
    ),
    otherLongNet: checkNumber(
      scenario.otherLongNet,
      -MAX_AMOUNT,
      MAX_AMOUNT,
      'This is larger than Harvest can model.',
    ),
    ordinaryRate: checkRate(scenario.ordinaryRate),
    longTermRate: checkRate(scenario.longTermRate),
    acquiredOn: isCalendarDate(lot.acquiredOn) ? '' : 'Enter a valid date.',
    saleDate: isCalendarDate(scenario.saleDate) ? '' : 'Enter a valid date.',
  };

  if (!errors.shares && !errors.sharesToSell && scenario.sharesToSell > lot.shares)
    errors.sharesToSell = 'You can’t sell more shares than you own.';
  if (!errors.acquiredOn && !errors.saleDate && scenario.saleDate < lot.acquiredOn)
    errors.saleDate = 'The sale can’t be before the purchase.';
  if (
    !errors.sharesToSell &&
    !errors.currentPrice &&
    !errors.sellingCosts &&
    toCents(scenario.sellingCosts) > timesShares(scenario.sharesToSell, lot.currentPrice)
  )
    errors.sellingCosts = 'Costs can’t be more than the sale brings in.';

  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/** @param {number} rate */
function checkRate(rate) {
  if (!Number.isFinite(rate)) return 'Enter a number.';
  return rate < 0 || rate > 1 ? 'Enter a rate from 0 to 100.' : '';
}
