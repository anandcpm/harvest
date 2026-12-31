const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  trailingZeroDisplay: 'stripIfInteger',
});

/** @param {number} cents */
export const money = (cents) => currency.format(cents / 100).replace('-', '−');

/** @param {number} cents */
export const signedMoney = (cents) => (cents > 0 ? '+' : '') + money(cents);

/** @param {number} rate */
export const percent = (rate) =>
  `${(rate * 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;

/** @param {string} isoDate */
export const longDate = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    dateStyle: 'medium',
  });

/** @param {string} isoDate */
export const shortDate = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });
