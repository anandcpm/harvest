import { $ } from './dom.js';

/** @typedef {import('../domain/types.js').Scenario} Scenario */

const POSITION = ['shares', 'adjustedBasisPerShare', 'currentPrice', 'sharesToSell'];
const RATES = ['ordinaryRate', 'longTermRate'];
const AMOUNTS = [
  'otherShortNet',
  'otherLongNet',
  'priorShortLoss',
  'priorLongLoss',
  'sellingCosts',
];
const DATES = ['acquiredOn', 'saleDate'];

/** Fields that show a message when validation fails. */
const CHECKED = [...POSITION, ...RATES, ...AMOUNTS, ...DATES];

/** @param {string} id */
const input = (id) => /** @type {HTMLInputElement | HTMLSelectElement} */ ($(id));

/** @param {string} id A blank field is not zero, so it reads as NaN and fails validation. */
const number = (id) => (input(id).value.trim() === '' ? NaN : Number(input(id).value));

/** @returns {Scenario} */
export function readScenario() {
  return {
    lot: {
      id: 'planner',
      ticker: input('ticker').value.trim(),
      name: input('fundName').value.trim(),
      fundType: /** @type {Scenario['lot']['fundType']} */ (input('fundType').value),
      accountType: /** @type {Scenario['lot']['accountType']} */ (input('accountType').value),
      acquiredOn: input('acquiredOn').value,
      shares: number('shares'),
      adjustedBasisPerShare: number('adjustedBasisPerShare'),
      currentPrice: number('currentPrice'),
    },
    saleDate: input('saleDate').value,
    sharesToSell: number('sharesToSell'),
    sellingCosts: number('sellingCosts'),
    otherShortNet: number('otherShortNet'),
    otherLongNet: number('otherLongNet'),
    priorShortLoss: number('priorShortLoss'),
    priorLongLoss: number('priorLongLoss'),
    filingStatus: /** @type {Scenario['filingStatus']} */ (input('filingStatus').value),
    ordinaryRate: number('ordinaryRate') / 100,
    longTermRate: number('longTermRate') / 100,
  };
}

/** @param {Scenario} scenario */
export function writeScenario({ lot, ...scenario }) {
  const { name, id, ...lotFields } = lot;
  const values = {
    ...scenario,
    ...lotFields,
    fundName: name,
    ordinaryRate: scenario.ordinaryRate * 100,
    longTermRate: scenario.longTermRate * 100,
  };
  for (const [field, value] of Object.entries(values)) input(field).value = String(value);
}

/** Empty the position, dates and rates. Optional amounts go back to zero. */
export function clearForm() {
  for (const field of ['ticker', 'fundName', ...POSITION, ...RATES, ...DATES])
    input(field).value = '';
  for (const field of AMOUNTS) input(field).value = '0';
  input('fundType').value = 'ETF';
  input('accountType').value = 'taxable';
  input('filingStatus').value = 'single';
}

/** @param {import('../domain/validation.js').Errors} errors */
export function showErrors(errors) {
  for (const field of CHECKED) {
    const message = errors[field] ?? '';
    const note = $(`${field}-error`);
    note.textContent = message;
    note.hidden = !message;
    input(field).setAttribute('aria-invalid', String(Boolean(message)));
  }
  const hiddenFields = ['priorShortLoss', 'priorLongLoss', 'sellingCosts'];
  if (hiddenFields.some((field) => errors[field]))
    /** @type {HTMLDetailsElement} */ ($('more-inputs')).open = true;
}
