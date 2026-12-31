/**
 * Shared shapes. Amounts entered by the user are in dollars; every calculated amount is an
 * integer number of cents. Rates are decimals (0.15 = 15%). Dates are ISO calendar dates.
 *
 * @typedef {'short' | 'long'} Character
 * @typedef {'single' | 'joint' | 'separate' | 'headOfHousehold' | 'qualifyingSurvivingSpouse'} FilingStatus
 * @typedef {'unreviewed' | 'none' | 'known'} WashSaleStatus
 *
 * @typedef {object} Lot
 * @property {string} id
 * @property {string} ticker
 * @property {string} name
 * @property {'ETF' | 'mutualFund'} fundType
 * @property {'taxable' | 'retirement'} accountType
 * @property {string} acquiredOn
 * @property {number} shares
 * @property {number} adjustedBasisPerShare
 * @property {number} currentPrice
 *
 * @typedef {object} Scenario
 * @property {Lot} lot
 * @property {string} saleDate
 * @property {number} sharesToSell
 * @property {number} sellingCosts
 * @property {number} otherShortNet Signed: gains positive, losses negative.
 * @property {number} otherLongNet Signed: gains positive, losses negative.
 * @property {number} priorShortLoss Nonnegative, and not already included in otherShortNet.
 * @property {number} priorLongLoss Nonnegative, and not already included in otherLongNet.
 * @property {FilingStatus} filingStatus
 * @property {number} ordinaryRate
 * @property {number} longTermRate
 *
 * @typedef {object} Outcome One side of the comparison, in cents.
 * @property {number} taxableShort Net short-term gain left after netting.
 * @property {number} taxableLong Net long-term gain left after netting.
 * @property {number} deduction Net loss deducted from ordinary income.
 * @property {number} carryShort Short-term loss carried into next year.
 * @property {number} carryLong Long-term loss carried into next year.
 * @property {number} taxOnShort
 * @property {number} taxOnLong
 * @property {number} taxFromDeduction Zero or negative.
 * @property {number} tax
 *
 * @typedef {object} Position In cents.
 * @property {number} marketValue
 * @property {number} unrealized
 * @property {number} proceeds After selling costs.
 * @property {number} basisSold
 * @property {number} realized
 * @property {Character} character
 *
 * @typedef {object} Allocation How the harvested loss is used, in cents. The parts add up to the loss.
 * @property {number} shortGains
 * @property {number} longGains
 * @property {number} deduction
 * @property {number} carryforward
 *
 * @typedef {object} Estimate
 * @property {Outcome} baseline
 * @property {Outcome} proposed
 * @property {number} taxReduction Negative means an estimated tax increase.
 * @property {Allocation | null} allocation Null when the sale does not realize a loss.
 *
 * @typedef {object} Evaluation
 * @property {Position} position
 * @property {'retirement' | 'washSale' | null} blocked
 * @property {boolean} conditional True while the loss depends on an unfinished wash-sale review.
 * @property {Estimate | null} estimate
 */
export {};
