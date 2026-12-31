/** @param {Date} date */
const iso = (date) => date.toISOString().slice(0, 10);

/** @param {string} value */
function parts(value) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

/** @param {string} value */
export function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { year, month, day } = parts(value);
  if (year < 1900 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return !Number.isNaN(date.getTime()) && iso(date) === value;
}

/**
 * @param {string} value
 * @param {number} days
 */
export function addDays(value, days) {
  const { year, month, day } = parts(value);
  return iso(new Date(Date.UTC(year, month - 1, day + days)));
}

/**
 * The first sale date that counts as long-term.
 *
 * The holding period starts the day after purchase (IRS Publication 550) and runs in calendar
 * months, so a sale is long-term from the same date one year after that start. Shares bought on
 * the last day of a month therefore become long-term on the first day of a month, which extends
 * the approach of Rev. Rul. 66-7. A start date of February 29 rolls over to March 1.
 *
 * @param {string} acquiredOn
 */
export function firstLongTermDate(acquiredOn) {
  const { year, month, day } = parts(addDays(acquiredOn, 1));
  return iso(new Date(Date.UTC(year + 1, month - 1, day)));
}

/**
 * @param {string} acquiredOn
 * @param {string} saleDate
 * @returns {import('./types.js').Character}
 */
export const characterOf = (acquiredOn, saleDate) =>
  saleDate >= firstLongTermDate(acquiredOn) ? 'long' : 'short';

/** @param {string} saleDate */
export const washSaleWindow = (saleDate) => ({
  from: addDays(saleDate, -30),
  to: addDays(saleDate, 30),
});
