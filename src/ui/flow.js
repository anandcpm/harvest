import { $, make } from './dom.js';
import { money } from './format.js';

/**
 * One destination for part of the loss.
 *
 * @typedef {object} Stream
 * @property {'long' | 'short' | 'income' | 'later' | 'held'} kind Sets the color.
 * @property {number} amount In cents.
 * @property {string} label
 * @property {string} effect
 */

const SVG = 'http://www.w3.org/2000/svg';
const LOSS_HEIGHT = 220;
const ROW_HEIGHT = 84;
const GAP = 10;
const THINNEST = 3;

/** @param {string} tag @param {Record<string, string | number>} attributes */
function svg(tag, attributes) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, `${value}`);
  return element;
}

/**
 * Draws the loss as one block that splits into streams, each as thick as its share of the loss.
 * Only the curves are SVG, stretched to fit. The labels are ordinary text, so they stay readable
 * at any width and to screen readers.
 *
 * @param {number} loss In cents.
 * @param {Stream[]} streams
 */
export function renderFlow(loss, streams) {
  const used = streams.filter((stream) => stream.amount > 0);
  const thickness = used.map(({ amount }) => Math.max(THINNEST, (amount / loss) * LOSS_HEIGHT));
  const rows = thickness.map((size) => Math.max(ROW_HEIGHT, size));
  const total = rows.reduce((sum, row) => sum + row, GAP * (rows.length - 1));
  const height = Math.max(LOSS_HEIGHT, total);

  const lossTop = (height - LOSS_HEIGHT) / 2;
  const source = make('div', '', 'flow-loss');
  source.style.top = `${lossTop}px`;
  source.style.height = `${LOSS_HEIGHT}px`;
  if (money(loss).length > 8) source.classList.add('wide');
  source.append(make('strong', money(loss)), make('span', 'loss'));

  const ribbons = svg('svg', {
    viewBox: `0 0 100 ${height}`,
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
  });
  const list = make('ol', '', 'flow-ends');

  let from = lossTop;
  let rowTop = (height - total) / 2;
  used.forEach(({ kind, amount, label, effect }, index) => {
    const size = thickness[index];
    const share = (amount / loss) * LOSS_HEIGHT;
    const to = rowTop + (rows[index] - size) / 2;
    ribbons.append(
      svg('path', {
        class: `ribbon ${kind}`,
        d: `M0 ${from}C50 ${from} 50 ${to} 100 ${to}V${to + size}C50 ${to + size} 50 ${from + share} 0 ${from + share}Z`,
      }),
    );

    const row = make('li', '', kind);
    row.style.top = `${rowTop}px`;
    row.style.height = `${rows[index]}px`;
    const end = make('i');
    end.style.height = `${size}px`;
    const text = make('div');
    text.append(make('strong', money(amount)), make('span', label), make('em', effect));
    row.append(end, text);
    list.append(row);

    from += share;
    rowTop += rows[index] + GAP;
  });

  const chart = $('flow-chart');
  // Pours in once, when the page opens, rather than on every keystroke.
  if (!chart.childElementCount) ribbons.classList.add('pour');
  chart.style.height = `${height}px`;
  chart.replaceChildren(source, ribbons, list);
}

/**
 * Two bars on one scale around zero: left lowers the user's tax, right adds to it.
 *
 * @param {number} hold In cents.
 * @param {number} sell In cents.
 */
export function renderTaxBars(hold, sell) {
  const widest = Math.max(Math.abs(hold), Math.abs(sell), 1);
  for (const [id, tax] of /** @type {[string, number][]} */ ([
    ['hold', hold],
    ['sell', sell],
  ])) {
    const width = (Math.abs(tax) / widest) * 50;
    const bar = $(`${id}-bar`);
    bar.style.width = `${width}%`;
    bar.style.left = `${tax < 0 ? 50 - width : 50}%`;
    bar.className = tax < 0 ? 'lowers' : 'adds';
    $(`${id}-tax`).textContent = (tax > 0 ? '+' : '') + money(tax);
  }
}
