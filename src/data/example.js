/** @typedef {'longGains' | 'shortGains' | 'noGains'} ExampleName */

/**
 * An illustrative VTI holding, with made-up prices, bought two years before the sale. The sale date is today, so the example never
 * goes stale.
 *
 * @param {string} today
 * @param {ExampleName} [name]
 * @returns {import('../domain/types.js').Scenario}
 */
export function exampleScenario(today, name = 'longGains') {
  const boughtOn = `${Number(today.slice(0, 4)) - 2}${today.slice(4)}`;
  return {
    lot: {
      id: 'example',
      ticker: 'VTI',
      name: 'Vanguard Total Stock Market ETF',
      fundType: 'ETF',
      accountType: 'taxable',
      acquiredOn: boughtOn.replace('-02-29', '-02-28'),
      shares: 100,
      adjustedBasisPerShare: 350,
      currentPrice: 250,
    },
    saleDate: today,
    sharesToSell: 100,
    sellingCosts: 0,
    otherShortNet: name === 'shortGains' ? 2000 : 0,
    otherLongNet: name === 'longGains' ? 2000 : 0,
    priorShortLoss: 0,
    priorLongLoss: 0,
    filingStatus: 'single',
    ordinaryRate: 0.24,
    longTermRate: 0.15,
  };
}
