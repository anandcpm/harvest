import { firstLongTermDate, isCalendarDate, washSaleWindow } from '../domain/dates.js';
import { deductionLimit } from '../domain/tax.js';
import { $, make } from './dom.js';
import { longDate, money, percent, signedMoney } from './format.js';

/** @typedef {import('../domain/types.js').Scenario} Scenario */
/** @typedef {import('../domain/types.js').Evaluation} Evaluation */
/** @typedef {import('../domain/types.js').Estimate} Estimate */
/** @typedef {import('../domain/types.js').WashSaleStatus} WashSaleStatus */

const WASH_STATUS = {
  unreviewed: 'Until you check, treat every result below as conditional.',
  none: 'Results assume the full loss is deductible.',
  known: 'No estimate is shown, because some or all of this loss may not be deductible now.',
};

/** @param {string} id @param {string} text */
const setText = (id, text) => {
  $(id).textContent = text;
};

/** @param {string} name @param {number} cents */
const gainOrLoss = (name, cents) => `${name} ${cents > 0 ? 'gain' : 'loss'}`;

/**
 * @param {Scenario} scenario
 * @param {Evaluation | null} result Null while an input is missing or invalid.
 * @param {WashSaleStatus} washSale
 */
export function renderResults(scenario, result, washSale) {
  renderDates(scenario);
  const estimate = result?.estimate ?? null;
  const isLoss = result !== null && result.position.realized < 0;

  $('wash-box').hidden = !isLoss || result.blocked === 'retirement';
  if (isLoss) {
    const { from, to } = washSaleWindow(scenario.saleDate);
    setText(
      'wash-window',
      `Look for purchases of the same or a substantially identical investment from ${longDate(from)} to ${longDate(to)}, in every account, including your IRA and your spouse’s.`,
    );
    const keepsRecentShares =
      scenario.lot.acquiredOn >= from && scenario.sharesToSell < scenario.lot.shares;
    setText(
      'wash-status',
      WASH_STATUS[washSale] +
        (keepsRecentShares && washSale !== 'known'
          ? ' You bought this lot within 30 days of the sale and are keeping part of it, so check those shares too.'
          : ''),
    );
  }

  renderMetrics(result);
  setText('summary', summarize(scenario, result));

  $('compare').hidden = !estimate;
  $('waterfall').hidden = !estimate?.allocation;
  $('figures').hidden = !estimate?.allocation;
  if (!result || !estimate) return;
  renderComparison(scenario, result, estimate);
  if (estimate.allocation) renderAllocation(scenario, result, estimate, estimate.allocation);
}

/** @param {Scenario} scenario */
function renderDates({ lot, saleDate }) {
  const longFrom = isCalendarDate(lot.acquiredOn) ? firstLongTermDate(lot.acquiredOn) : '';
  setText('term-hint', longFrom && `A sale counts as long-term from ${longDate(longFrom)}.`);
  const known = longFrom && isCalendarDate(saleDate) && saleDate >= lot.acquiredOn;
  $('term-tag').hidden = !known;
  if (known)
    setText(
      'term-tag',
      `${saleDate >= longFrom ? 'Long-term' : 'Short-term'} · Tax year ${saleDate.slice(0, 4)}`,
    );
}

/** @param {Evaluation | null} result */
function renderMetrics(result) {
  const { unrealized = 0, realized = 0 } = result?.position ?? {};
  const change = result?.estimate?.taxReduction ?? 0;
  const taxLabel = change < 0 ? 'Estimated tax increase' : 'Estimated tax reduction';
  const taxValue = result?.estimate ? money(Math.abs(change)) : '—';

  setText('unrealized-label', gainOrLoss('Unrealized', unrealized));
  setText('unrealized', result ? money(Math.abs(unrealized)) : '—');
  setText('realized-label', gainOrLoss('Realized', realized));
  setText('realized', result ? money(Math.abs(realized)) : '—');
  setText('tax-label', taxLabel);
  setText('tax', taxValue);
  setText('tax-note', result?.conditional ? 'If the loss is deductible' : '');
  // Green is reserved for a reduction the user can rely on under the stated assumptions.
  $('tax').className =
    change < 0 ? 'negative' : change > 0 && !result?.conditional ? 'positive' : '';
  setText('peek-label', taxLabel + (result?.conditional ? ', if deductible' : ''));
  setText('peek-value', taxValue);
}

/**
 * @param {Scenario} scenario
 * @param {Evaluation | null} result
 */
function summarize(scenario, result) {
  if (!result) return 'Complete the highlighted fields to see an estimate.';
  const { realized, character } = result.position;
  if (result.blocked === 'retirement')
    return 'Losses inside a retirement account can’t be harvested. Choose a taxable account to see an estimate. Purchases in a retirement account can still cause a wash sale elsewhere.';
  if (result.blocked === 'washSale')
    return 'A wash sale can disallow all or part of the loss for now. The disallowed amount is usually added to the cost basis of the replacement shares, but not when they are bought in an IRA. Harvest doesn’t calculate these adjustments.';

  const { taxReduction = 0, allocation } = result.estimate ?? {};
  const year = scenario.saleDate.slice(0, 4);
  const shares = scenario.sharesToSell.toLocaleString('en-US', { maximumFractionDigits: 6 });
  const sale = `Selling ${shares} ${scenario.sharesToSell === 1 ? 'share' : 'shares'}`;
  if (realized === 0) return `${sale} breaks even, so there is no loss to harvest.`;
  const outcome = `${sale} realizes a ${money(Math.abs(realized))} ${character}-term ${realized < 0 ? 'loss' : 'gain'}.`;
  if (realized > 0)
    return `${outcome} There is no loss to harvest. ${
      taxReduction < 0
        ? `Your ${year} federal tax would be an estimated ${money(-taxReduction)} higher than if you hold.`
        : `Your other losses absorb it, so your estimated ${year} federal tax doesn’t change.`
    }`;
  const condition = result.conditional ? ', if the loss is deductible' : '';
  if (taxReduction > 0)
    return `${outcome} Your ${year} federal tax would be an estimated ${money(taxReduction)} lower than if you hold${condition}.`;
  return `${outcome} Your estimated ${year} federal tax doesn’t change.${
    allocation?.carryforward ? ' The loss is carried forward to later years.' : ''
  }`;
}

/**
 * Each bar starts where the one above it ended, so the steps visibly use up the loss.
 *
 * @param {Scenario} scenario
 * @param {Evaluation} result
 * @param {Estimate} estimate
 * @param {import('../domain/types.js').Allocation} allocation
 */
function renderAllocation(
  scenario,
  { position },
  { baseline, proposed, taxReduction },
  allocation,
) {
  const loss = -position.realized;
  const isLong = position.character === 'long';
  const year = Number(scenario.saleDate.slice(0, 4));

  /** @param {'short' | 'long'} type @param {string} note */
  const gains = (type, note) => ({
    label: `Offsets ${type}-term gains`,
    amount: type === 'short' ? allocation.shortGains : allocation.longGains,
    saved:
      type === 'short'
        ? baseline.taxOnShort - proposed.taxOnShort
        : baseline.taxOnLong - proposed.taxOnLong,
    rate: type === 'short' ? scenario.ordinaryRate : scenario.longTermRate,
    note,
    later: false,
  });
  const sameType = `${isLong ? 'Long' : 'Short'}-term losses go against ${isLong ? 'long' : 'short'}-term gains first.`;
  const crossOver = 'Any loss left over crosses to the other type.';
  const steps = [
    gains(isLong ? 'long' : 'short', sameType),
    gains(isLong ? 'short' : 'long', crossOver),
    {
      label: 'Reduces ordinary income',
      amount: allocation.deduction,
      saved: baseline.taxFromDeduction - proposed.taxFromDeduction,
      rate: scenario.ordinaryRate,
      note: `Limited to ${money(deductionLimit(scenario.filingStatus))} a year in total.`,
      later: false,
    },
    {
      label: `Carries forward to ${year + 1}`,
      amount: allocation.carryforward,
      saved: 0,
      rate: 0,
      note: 'Available for later years. No tax effect this year.',
      later: true,
    },
  ];

  setText('waterfall-title', `Where the ${money(loss)} loss goes`);
  let used = 0;
  $('waterfall-rows').replaceChildren(
    ...steps.map((step) => {
      const row = make('li', '', step.amount ? '' : 'unused');
      const heading = make('div', '', 'step-heading');
      heading.append(make('span', step.label), make('strong', money(step.amount)));
      const track = make('div', '', 'track');
      track.setAttribute('aria-hidden', 'true');
      const bar = make('i', '', step.later ? 'later' : '');
      bar.style.left = `${(used / loss) * 100}%`;
      bar.style.width = `${(step.amount / loss) * 100}%`;
      track.append(bar);
      used += step.amount;
      const effect =
        step.amount && !step.later
          ? ` ${money(step.amount)} × ${percent(step.rate)} = ${money(step.saved)} less tax.`
          : '';
      row.append(heading, track, make('p', step.note + effect));
      return row;
    }),
  );

  setText('fig-proceeds', money(position.proceeds));
  setText('fig-loss', money(loss));
  setText('fig-tax', money(taxReduction));
  setText('fig-carry', money(allocation.carryforward));
}

/**
 * @param {Scenario} scenario
 * @param {Evaluation} result
 * @param {Estimate} estimate
 */
function renderComparison(scenario, { position, conditional }, { baseline, proposed }) {
  const nextYear = Number(scenario.saleDate.slice(0, 4)) + 1;
  setText(
    'compare-intro',
    `Totals after netting your other gains and losses.${
      conditional ? ' The Sell column assumes the loss is deductible.' : ''
    }`,
  );
  /** @type {[string, number, number][]} */
  const rows = [
    ['Sale proceeds', 0, position.proceeds],
    ['Short-term gains taxed', baseline.taxableShort, proposed.taxableShort],
    ['Long-term gains taxed', baseline.taxableLong, proposed.taxableLong],
    ['Deducted from ordinary income', baseline.deduction, proposed.deduction],
    [`Short-term loss carried to ${nextYear}`, baseline.carryShort, proposed.carryShort],
    [`Long-term loss carried to ${nextYear}`, baseline.carryLong, proposed.carryLong],
    ['Estimated federal tax effect', baseline.tax, proposed.tax],
  ];
  $('compare-rows').replaceChildren(
    ...rows.map(([label, hold, sell]) => {
      const row = document.createElement('tr');
      const heading = make('th', label);
      heading.setAttribute('scope', 'row');
      row.append(heading);
      for (const [column, text] of [
        ['Hold', money(hold)],
        ['Sell', money(sell)],
        ['Difference', signedMoney(sell - hold)],
      ]) {
        const cell = make('td', text);
        cell.dataset.label = column;
        row.append(cell);
      }
      return row;
    }),
  );
}
