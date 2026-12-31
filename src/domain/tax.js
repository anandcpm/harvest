import { characterOf } from './dates.js';
import { timesRate, timesShares, toCents } from './money.js';

/** @typedef {import('./types.js').Scenario} Scenario */
/** @typedef {import('./types.js').Outcome} Outcome */

/** @param {import('./types.js').FilingStatus} filingStatus */
export const deductionLimit = (filingStatus) => (filingStatus === 'separate' ? 150_000 : 300_000);

/**
 * Net one year of short-term and long-term results, given in cents. Follows Schedule D and
 * Publication 550 Worksheet 4-1, assuming taxable income is high enough to use the deduction.
 *
 * @param {number} short
 * @param {number} long
 * @param {Pick<Scenario, 'filingStatus' | 'ordinaryRate' | 'longTermRate'>} assumptions
 * @returns {Outcome}
 */
export function settleYear(short, long, { filingStatus, ordinaryRate, longTermRate }) {
  // A net loss of one character offsets a net gain of the other.
  if (short < 0 !== long < 0) {
    const offset = Math.min(Math.abs(short), Math.abs(long));
    short += short < 0 ? offset : -offset;
    long += long < 0 ? offset : -offset;
  }
  const taxableShort = Math.max(short, 0);
  const taxableLong = Math.max(long, 0);
  const shortLoss = Math.max(-short, 0);
  const longLoss = Math.max(-long, 0);

  // The deduction uses short-term losses first. What remains keeps its character.
  const deduction = Math.min(shortLoss + longLoss, deductionLimit(filingStatus));
  const fromShort = Math.min(shortLoss, deduction);

  const taxOnShort = timesRate(taxableShort, ordinaryRate);
  const taxOnLong = timesRate(taxableLong, longTermRate);
  const taxFromDeduction = 0 - timesRate(deduction, ordinaryRate);
  return {
    taxableShort,
    taxableLong,
    deduction,
    carryShort: shortLoss - fromShort,
    carryLong: longLoss - (deduction - fromShort),
    taxOnShort,
    taxOnLong,
    taxFromDeduction,
    tax: taxOnShort + taxOnLong + taxFromDeduction,
  };
}

/**
 * @param {Scenario} scenario
 * @returns {import('./types.js').Position}
 */
export function describePosition({ lot, saleDate, sharesToSell, sellingCosts }) {
  const marketValue = timesShares(lot.shares, lot.currentPrice);
  const proceeds = timesShares(sharesToSell, lot.currentPrice) - toCents(sellingCosts);
  const basisSold = timesShares(sharesToSell, lot.adjustedBasisPerShare);
  return {
    marketValue,
    unrealized: marketValue - timesShares(lot.shares, lot.adjustedBasisPerShare),
    proceeds,
    basisSold,
    realized: proceeds - basisSold,
    character: characterOf(lot.acquiredOn, saleDate),
  };
}

/**
 * Compare holding with selling. Expects a scenario that has passed validation.
 *
 * @param {Scenario} scenario
 * @param {import('./types.js').WashSaleStatus} washSale
 * @returns {import('./types.js').Evaluation}
 */
export function evaluate(scenario, washSale) {
  const position = describePosition(scenario);
  const { realized, character } = position;
  const isLoss = realized < 0;
  const blocked =
    scenario.lot.accountType === 'retirement'
      ? 'retirement'
      : isLoss && washSale === 'known'
        ? 'washSale'
        : null;
  if (blocked) return { position, blocked, conditional: false, estimate: null };

  const short = toCents(scenario.otherShortNet) - toCents(scenario.priorShortLoss);
  const long = toCents(scenario.otherLongNet) - toCents(scenario.priorLongLoss);
  const baseline = settleYear(short, long, scenario);
  const proposed = settleYear(
    short + (character === 'short' ? realized : 0),
    long + (character === 'long' ? realized : 0),
    scenario,
  );
  return {
    position,
    blocked,
    conditional: isLoss && washSale === 'unreviewed',
    estimate: {
      baseline,
      proposed,
      taxReduction: baseline.tax - proposed.tax,
      // Differences between the two outcomes, so existing losses are never counted twice.
      allocation: isLoss
        ? {
            shortGains: baseline.taxableShort - proposed.taxableShort,
            longGains: baseline.taxableLong - proposed.taxableLong,
            deduction: proposed.deduction - baseline.deduction,
            carryforward:
              proposed.carryShort + proposed.carryLong - baseline.carryShort - baseline.carryLong,
          }
        : null,
    },
  };
}
