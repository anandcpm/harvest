import assert from 'node:assert/strict';
import test from 'node:test';
import { exampleScenario } from '../src/data/example.js';
import { evaluate, settleYear } from '../src/domain/tax.js';
import { TODAY, scenarioWith } from './helpers.js';

const dollars = (cents) => cents / 100;

function summarize(scenario, washSale = 'none') {
  const { estimate } = evaluate(scenario, washSale);
  const { allocation, proposed, taxReduction } = estimate;
  return {
    shortGains: dollars(allocation.shortGains),
    longGains: dollars(allocation.longGains),
    deduction: dollars(allocation.deduction),
    carryShort: dollars(proposed.carryShort),
    carryLong: dollars(proposed.carryLong),
    reduction: dollars(taxReduction),
  };
}

const none = { shortGains: 0, longGains: 0, deduction: 0, carryShort: 0, carryLong: 0 };

const fixtures = [
  {
    name: 'spec: $3,000 long-term loss, $2,000 long-term gains',
    input: { result: -3000, otherLongNet: 2000 },
    expected: { ...none, longGains: 2000, deduction: 1000, reduction: 540 },
  },
  {
    name: 'spec: $10,000 long-term loss, $6,000 long-term gains',
    input: { result: -10000, otherLongNet: 6000 },
    expected: { ...none, longGains: 6000, deduction: 3000, carryLong: 1000, reduction: 1620 },
  },
  {
    name: 'spec: $10,000 long-term loss, no gains',
    input: { result: -10000 },
    expected: { ...none, deduction: 3000, carryLong: 7000, reduction: 720 },
  },
  {
    name: 'spec: the same loss, married filing separately',
    input: { result: -10000, filingStatus: 'separate' },
    expected: { ...none, deduction: 1500, carryLong: 8500, reduction: 360 },
  },
  {
    name: 'spec: $5,000 long-term loss, $4,000 short-term gains',
    input: { result: -5000, otherShortNet: 4000 },
    expected: { ...none, shortGains: 4000, deduction: 1000, reduction: 1200 },
  },
  {
    name: 'spec: $2,000 long-term loss on top of a $4,000 short-term loss',
    input: { result: -2000, otherShortNet: -4000 },
    expected: { ...none, carryShort: 1000, carryLong: 2000, reduction: 0 },
  },
  {
    name: 'long-term loss crosses over to short-term gains',
    input: { result: -5000, otherShortNet: 4000, otherLongNet: 2000 },
    expected: { ...none, shortGains: 3000, longGains: 2000, reduction: 1020 },
  },
  {
    name: 'short-term loss uses short-term gains first',
    input: { result: -5000, character: 'short', otherShortNet: 4000, otherLongNet: 2000 },
    expected: { ...none, shortGains: 4000, longGains: 1000, reduction: 1110 },
  },
  {
    name: 'prior carryforwards use up gains before the harvested loss does',
    input: { result: -3000, otherLongNet: 2000, priorLongLoss: 1500 },
    expected: { ...none, longGains: 500, deduction: 2500, reduction: 675 },
  },
];

for (const { name, input, expected } of fixtures)
  test(name, () => assert.deepEqual(summarize(scenarioWith(input)), expected));

test('spec: a $2,000 long-term gain costs an estimated $300', () => {
  const { estimate } = evaluate(scenarioWith({ result: 2000 }), 'none');
  assert.equal(estimate.taxReduction, -30000);
  assert.equal(estimate.allocation, null);
});

test('the preloaded examples give the documented results', () => {
  const reduction = (name) => evaluate(exampleScenario(TODAY, name), 'none').estimate.taxReduction;
  assert.equal(reduction('longGains'), 102000);
  assert.equal(reduction('shortGains'), 120000);
  assert.equal(reduction('noGains'), 72000);
});

test('IRS Publication 550 example: $7,000 loss on a joint return', () => {
  const year = settleYear(0, -700000, {
    filingStatus: 'joint',
    ordinaryRate: 0.24,
    longTermRate: 0.15,
  });
  assert.equal(year.deduction, 300000);
  assert.equal(year.carryLong, 400000);
});

test('the deduction uses short-term losses before long-term losses', () => {
  const year = settleYear(-200000, -500000, {
    filingStatus: 'single',
    ordinaryRate: 0.24,
    longTermRate: 0.15,
  });
  assert.equal(year.carryShort, 0);
  assert.equal(year.carryLong, 400000);
});

test('a known wash sale removes the estimate, and an open review makes it conditional', () => {
  const loss = scenarioWith({ result: -3000 });
  assert.equal(evaluate(loss, 'known').blocked, 'washSale');
  assert.equal(evaluate(loss, 'known').estimate, null);
  assert.equal(evaluate(loss, 'unreviewed').conditional, true);
  assert.equal(evaluate(loss, 'none').conditional, false);
});

test('wash-sale status does not hide the tax on a gain', () => {
  const result = evaluate(scenarioWith({ result: 2000 }), 'known');
  assert.equal(result.blocked, null);
  assert.equal(result.estimate.taxReduction, -30000);
});

test('retirement accounts get no estimate', () => {
  const scenario = scenarioWith({ result: -3000, lot: { accountType: 'retirement' } });
  assert.equal(evaluate(scenario, 'none').blocked, 'retirement');
  assert.equal(evaluate(scenario, 'none').estimate, null);
});

test('zero price, fractional shares and selling costs stay exact', () => {
  const worthless = evaluate(scenarioWith({ result: -20000 }), 'none');
  assert.equal(worthless.position.proceeds, 0);
  assert.equal(worthless.position.realized, -2000000);

  const { position } = evaluate(
    scenarioWith({
      result: 0,
      sharesToSell: 1.005,
      sellingCosts: 0.1,
      lot: { shares: 10.123456, adjustedBasisPerShare: 0, currentPrice: 1 },
    }),
    'none',
  );
  assert.equal(position.proceeds, 101 - 10); // $1.005 rounds up to $1.01
  assert.equal(position.marketValue, 1012);
});

test('the allocation always adds up to the harvested loss', () => {
  let seed = 7;
  const random = (min, max) => {
    seed = (seed * 48271) % 2147483647;
    return Math.round((min + (seed / 2147483647) * (max - min)) * 100) / 100;
  };
  for (let i = 0; i < 5000; i += 1) {
    const scenario = scenarioWith({
      result: random(-19000, -0.01),
      character: i % 2 ? 'long' : 'short',
      filingStatus: i % 3 ? 'single' : 'separate',
      otherShortNet: random(-9000, 9000),
      otherLongNet: random(-9000, 9000),
      priorShortLoss: i % 5 ? 0 : random(0, 9000),
      priorLongLoss: i % 7 ? 0 : random(0, 9000),
    });
    const { position, estimate } = evaluate(scenario, 'none');
    const parts = Object.values(estimate.allocation);
    assert.ok(parts.every((part) => part >= 0));
    assert.equal(
      parts.reduce((sum, part) => sum + part, 0),
      -position.realized,
    );
    assert.ok(estimate.taxReduction >= 0);
  }
});
