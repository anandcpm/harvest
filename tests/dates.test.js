import assert from 'node:assert/strict';
import test from 'node:test';
import {
  characterOf,
  firstLongTermDate,
  isCalendarDate,
  washSaleWindow,
} from '../src/domain/dates.js';

const cases = [
  ['the exact anniversary is short-term', '2025-03-10', '2026-03-10', 'short'],
  ['the day after the anniversary is long-term', '2025-03-10', '2026-03-11', 'long'],
  ['a same-day sale is short-term', '2025-03-10', '2025-03-10', 'short'],
  ['IRS Publication 550 example, short-term', '2024-01-31', '2025-01-29', 'short'],
  ['IRS Publication 550 example, long-term', '2024-01-31', '2025-02-06', 'long'],
  ['bought at month end, sold on the anniversary', '2024-01-31', '2025-01-31', 'short'],
  ['bought at month end, sold on the first of the month', '2024-01-31', '2025-02-01', 'long'],
  ['bought at the end of February, sold on leap day', '2023-02-28', '2024-02-29', 'short'],
  ['bought at the end of February, sold on March 1', '2023-02-28', '2024-03-01', 'long'],
  ['bought on leap day, sold on February 28', '2024-02-29', '2025-02-28', 'short'],
  ['bought on leap day, sold on March 1', '2024-02-29', '2025-03-01', 'long'],
  ['bought the day before leap day, sold on the anniversary', '2024-02-28', '2025-02-28', 'short'],
  ['bought the day before leap day, sold on March 1', '2024-02-28', '2025-03-01', 'long'],
];

for (const [name, acquiredOn, saleDate, expected] of cases)
  test(name, () => assert.equal(characterOf(acquiredOn, saleDate), expected));

test('the first long-term date crosses the year end', () =>
  assert.equal(firstLongTermDate('2025-12-31'), '2027-01-01'));

test('impossible dates are rejected', () => {
  for (const value of ['', '2025-02-29', '2025-13-01', '2025-1-1', '0001-01-01', 'soon'])
    assert.equal(isCalendarDate(value), false, value);
  assert.equal(isCalendarDate('2024-02-29'), true);
});

test('the wash-sale window spans 30 days each side', () =>
  assert.deepEqual(washSaleWindow('2026-12-30'), { from: '2026-11-30', to: '2027-01-29' }));
