const SCALE = 6;
const UNIT = 10n ** BigInt(SCALE);

/** @param {number} value */
const toScaled = (value) => BigInt(value.toFixed(SCALE).replace('.', ''));

/**
 * Divide, rounding halves away from zero.
 * @param {bigint} numerator
 * @param {bigint} denominator
 */
function divideRounded(numerator, denominator) {
  const negative = numerator < 0n;
  const size = negative ? -numerator : numerator;
  const rounded = Number((size + denominator / 2n) / denominator);
  return negative && rounded !== 0 ? -rounded : rounded;
}

/** @param {number} dollars */
export const toCents = (dollars) => divideRounded(toScaled(dollars) * 100n, UNIT);

/**
 * Shares times a per-share amount. Both keep six decimals, so fractional shares stay exact.
 * @param {number} shares
 * @param {number} perShare
 */
export const timesShares = (shares, perShare) =>
  divideRounded(toScaled(shares) * toScaled(perShare) * 100n, UNIT * UNIT);

/**
 * @param {number} cents
 * @param {number} rate
 */
export const timesRate = (cents, rate) => divideRounded(BigInt(cents) * toScaled(rate), UNIT);
