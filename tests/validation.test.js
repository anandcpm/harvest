import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleScenario } from '../src/data/example.js';
import { validate } from '../src/domain/validation.js';
import { TODAY } from './helpers.js';

const change = (changes, lot = {}) => {
  const base = exampleScenario(TODAY);
  return { ...base, ...changes, lot: { ...base.lot, ...lot } };
};

test('the examples and zero-price shares are valid', () => {
  assert.deepEqual(validate(change({})), {});
  assert.deepEqual(validate(change({}, { currentPrice: 0 })), {});
  assert.deepEqual(validate(change({ sharesToSell: 0.5 }, { shares: 0.5 })), {});
});

const invalid = [
  ['overselling', change({ sharesToSell: 101 }), 'sharesToSell'],
  ['selling nothing', change({ sharesToSell: 0 }), 'sharesToSell'],
  ['zero shares', change({}, { shares: 0 }), 'shares'],
  ['negative basis', change({}, { adjustedBasisPerShare: -1 }), 'adjustedBasisPerShare'],
  ['negative price', change({}, { currentPrice: -1 }), 'currentPrice'],
  ['blank price', change({}, { currentPrice: NaN }), 'currentPrice'],
  ['infinite gains', change({ otherLongNet: Infinity }), 'otherLongNet'],
  ['negative carryforward', change({ priorShortLoss: -1 }), 'priorShortLoss'],
  ['costs above proceeds', change({ sellingCosts: 7000.01 }, { currentPrice: 70 }), 'sellingCosts'],
  ['rate above 100%', change({ ordinaryRate: 1.01 }), 'ordinaryRate'],
  ['negative rate', change({ longTermRate: -0.01 }), 'longTermRate'],
  ['impossible date', change({ saleDate: '2025-02-30' }), 'saleDate'],
  ['sale before purchase', change({ saleDate: '2020-01-01' }), 'saleDate'],
];

for (const [name, scenario, field] of invalid)
  test(`rejects ${name}`, () => assert.deepEqual(Object.keys(validate(scenario)), [field]));
