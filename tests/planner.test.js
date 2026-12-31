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

beforeEach(() => $('reset').click());

test('starts with the $540 example, conditional on a wash-sale review', () => {
  assert.equal(text('realized'), '$3,000');
  assert.equal(text('tax'), '$540');
  assert.equal(text('tax-note'), 'If the loss is deductible');
  assert.equal($('tax').className, '');
  chooseWashSale('none');
  assert.equal(text('tax-note'), '');
  assert.equal($('tax').className, 'positive');
});

test('short-term gains have their own input and a higher-value example', () => {
  document.querySelector('[data-example="shortGains"]').click();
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
    $('reset').click();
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
  $('reset').click();
  type('accountType', 'retirement');
  assert.equal(text('tax'), '—');
  assert.match(text('summary'), /retirement account/);
});

test('a gain is shown as a tax increase, not a harvest', () => {
  type('currentPrice', '120');
  assert.equal(text('tax-label'), 'Estimated tax increase');
  assert.equal(text('tax'), '$300');
  assert.equal($('waterfall').hidden, true);
  assert.equal($('wash-box').hidden, true);
});
