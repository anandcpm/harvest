import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { beforeEach } from 'node:test';
import { JSDOM } from 'jsdom';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const { window } = new JSDOM(html, { url: 'http://localhost/' });
window.scrollTo = () => {};
Object.assign(globalThis, { window, document: window.document, location: window.location });
await import('../src/app.js');

const $ = (id) => document.getElementById(id);
const text = (id) => $(id).textContent;
const fire = (element, type) => element.dispatchEvent(new window.Event(type, { bubbles: true }));
const type = (id, value) => {
  $(id).value = value;
  fire($(id), 'input');
};
const chooseWashSale = (value) => {
  const choice = document.querySelector(`input[name="washSale"][value="${value}"]`);
  choice.checked = true;
  fire(choice, 'change');
};

/** Loads an example, then prices it at a $3,000 loss: 100 shares, $100 basis, $70 price. */
const loadLoss = (name = 'longGains') => {
  document.querySelector(`[data-example="${name}"]`).click();
  type('adjustedBasisPerShare', '100');
  type('currentPrice', '70');
};

beforeEach(() => loadLoss());

test('starts with VTI at a $350 basis and $250 price, a $10,000 loss', () => {
  $('reset').click();
  assert.equal($('ticker').value, 'VTI');
  assert.equal($('adjustedBasisPerShare').value, '350');
  assert.equal($('currentPrice').value, '250');
  assert.equal(text('realized'), '$10,000');
  assert.equal(text('tax'), '$1,020');
});

test('a $3,000 loss gives $540, conditional on a wash-sale review', () => {
  assert.equal(text('realized'), '$3,000');
  assert.equal(text('tax'), '$540');
  assert.equal(text('tax-note'), 'If the loss is deductible');
  assert.equal($('tax').className, '');
  chooseWashSale('none');
  assert.equal(text('tax-note'), '');
  assert.equal($('tax').className, 'positive');
});

test('short-term gains have their own input and a higher-value example', () => {
  loadLoss('shortGains');
  assert.equal($('otherShortNet').value, '2000');
  assert.equal($('otherLongNet').value, '0');
  assert.equal(text('tax'), '$720');
});

test('recalculates as the user types', () => {
  type('currentPrice', '60');
  assert.equal(text('realized'), '$4,000');
  assert.equal(text('tax'), '$780');
});

test('the comparison shows both sides and the difference', () => {
  const cells = [...$('compare-rows').lastElementChild.children].map((cell) => cell.textContent);
  assert.deepEqual(cells, ['Estimated federal tax effect', '$300', '−$240', '−$540']);
});

test('invalid and blank inputs show an error and no estimate', () => {
  for (const [id, value] of [
    ['sharesToSell', '101'],
    ['currentPrice', ''],
    ['ordinaryRate', '140'],
    ['sellingCosts', '-5'],
  ]) {
    loadLoss();
    type(id, value);
    assert.equal($(`${id}-error`).hidden, false, id);
    assert.equal(text('tax'), '—', id);
    assert.equal($('compare').hidden, true, id);
  }
  assert.equal($('more-inputs').open, true);
});

test('clearing leaves nothing misleading behind', () => {
  $('clear').click();
  assert.equal(text('tax'), '—');
  assert.doesNotMatch(document.querySelector('main').textContent, /NaN|Infinity|undefined/);
});

test('a known wash sale and a retirement account show no estimate', () => {
  chooseWashSale('known');
  assert.equal(text('tax'), '—');
  assert.match(text('summary'), /disallow/);
  loadLoss();
  type('accountType', 'retirement');
  assert.equal(text('tax'), '—');
  assert.match(text('summary'), /retirement account/);
});

test('a gain is shown as a tax increase, not a harvest', () => {
  type('currentPrice', '120');
  assert.equal(text('tax-label'), 'Estimated tax increase');
  assert.equal(text('tax'), '$300');
  assert.equal($('flow').hidden, true);
  assert.equal($('wash-box').hidden, true);
});

/** The chart as text: one line per stream. */
const streams = () =>
  [...document.querySelectorAll('.flow-ends div')].map((end) =>
    [...end.children].map((part) => part.textContent).join(' | '),
  );

test('the chart splits the whole loss and leaves out unused destinations', () => {
  $('reset').click();
  assert.deepEqual(streams(), [
    '$2,000 | Offsets long-term gains | $300 less tax at 15%',
    '$3,000 | Reduces ordinary income | $720 less tax at 24%',
    '$5,000 | Carries forward to 2027 | Not a tax saving yet'.replace(
      '2027',
      `${new Date().getFullYear() + 1}`,
    ),
  ]);
  assert.equal(document.querySelectorAll('.ribbon').length, 3);
});

test('a known wash sale shows the loss on hold, with no tax saving', () => {
  chooseWashSale('known');
  assert.deepEqual(streams(), ['$3,000 | May not count this year | No estimate']);
  assert.equal($('compare').hidden, true);
});

test('hold and harvest bars sit on opposite sides of zero', () => {
  assert.equal($('hold-tax').textContent, '+$300');
  assert.equal($('hold-bar').className, 'adds');
  assert.equal($('sell-tax').textContent, '−$240');
  assert.equal($('sell-bar').className, 'lowers');
});

test('results run from comparison to chart to numbers to the wash-sale check', () => {
  const order = ['compare', 'flow', 'tax', 'wash-box'].map($);
  for (const [index, element] of order.slice(1).entries())
    assert.ok(
      order[index].compareDocumentPosition(element) & window.Node.DOCUMENT_POSITION_FOLLOWING,
    );
  assert.equal($('condition').hidden, false);
  chooseWashSale('none');
  assert.equal($('condition').hidden, true);
});
