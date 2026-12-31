import { firstLongTermDate, isCalendarDate, washSaleWindow } from '../domain/dates.js';
import { $, make } from './dom.js';
import { renderFlow, renderTaxBars } from './flow.js';
import { longDate, money, percent, shortDate, signedMoney } from './format.js';

/** @typedef {import('../domain/types.js').Scenario} Scenario */
/** @typedef {import('../domain/types.js').Evaluation} Evaluation */
/** @typedef {import('../domain/types.js').Estimate} Estimate */
/** @typedef {import('../domain/types.js').WashSaleStatus} WashSaleStatus */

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
    const keepsRecentShares =
      scenario.lot.acquiredOn >= from && scenario.sharesToSell < scenario.lot.shares;
    setText(
      'wash-window',
      `Bought the same or a substantially identical fund from ${shortDate(from)} to ${shortDate(to)}? Check every account, including your IRA and your spouse’s.${
        keepsRecentShares
          ? ' You’re also keeping shares bought within 30 days of this sale, so count those.'
          : ''
      }`,
    );
  }

  renderMetrics(result);
  setText('summary', summarize(scenario, result));

  const isHeld = isLoss && result.blocked === 'washSale';
  $('compare').hidden = !estimate;
  $('condition').hidden = !result?.conditional;
  $('flow').hidden = !estimate?.allocation && !isHeld;
  if (isHeld) renderHeldLoss(result);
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
    return 'Losses inside a retirement account can’t be harvested. Choose a taxable account.';
  if (result.blocked === 'washSale')
    return 'A wash sale can disallow some or all of this loss for now, and usually adds it to the cost basis of the replacement shares, but not in an IRA. Harvest doesn’t calculate that.';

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
  if (taxReduction > 0)
    return `${result.conditional ? 'If no wash sale applies, selling' : 'Selling'} lowers your ${year} federal tax by an estimated ${money(taxReduction)}.`;
  return `Selling doesn’t change your estimated ${year} federal tax.${
    allocation?.carryforward ? ' The loss carries forward to later years.' : ''
  }`;
}

/** @param {Evaluation} result */
function describeGap({ position: { proceeds, realized } }) {
  return `${money(proceeds - realized)} cost basis − ${money(proceeds)} sale proceeds = ${money(-realized)} loss`;
}

/** @param {Evaluation} result */
function renderHeldLoss(result) {
  const loss = -result.position.realized;
  setText('flow-title', 'Your loss may be on hold');
  setText('flow-note', describeGap(result));
  renderFlow(loss, [
    { kind: 'held', amount: loss, label: 'May not count this year', effect: 'No estimate' },
  ]);
}

/**
 * @param {Scenario} scenario
 * @param {Evaluation} result
 * @param {Estimate} estimate
 * @param {import('../domain/types.js').Allocation} allocation
 */
function renderAllocation(scenario, result, { baseline, proposed }, allocation) {
  const year = Number(scenario.saleDate.slice(0, 4));
  /** @param {number} saved @param {number} rate */
  const effect = (saved, rate) => `${money(saved)} less tax at ${percent(rate)}`;
  /** @type {import('./flow.js').Stream} */
  const long = {
    kind: 'long',
    amount: allocation.longGains,
    label: 'Offsets long-term gains',
    effect: effect(baseline.taxOnLong - proposed.taxOnLong, scenario.longTermRate),
  };
  /** @type {import('./flow.js').Stream} */
  const short = {
    kind: 'short',
    amount: allocation.shortGains,
    label: 'Offsets short-term gains',
    effect: effect(baseline.taxOnShort - proposed.taxOnShort, scenario.ordinaryRate),
  };

  setText('flow-title', 'Where your loss goes');
  setText('flow-note', describeGap(result));
  renderFlow(-result.position.realized, [
    // Losses offset gains of their own type first.
    ...(result.position.character === 'long' ? [long, short] : [short, long]),
    {
      kind: 'income',
      amount: allocation.deduction,
      label: 'Reduces ordinary income',
      effect: effect(baseline.taxFromDeduction - proposed.taxFromDeduction, scenario.ordinaryRate),
    },
    {
      kind: 'later',
      amount: allocation.carryforward,
      label: `Carries forward to ${year + 1}`,
      effect: 'Not a tax saving yet',
    },
  ]);
}

/**
 * @param {Scenario} scenario
 * @param {Evaluation} result
 * @param {Estimate} estimate
 */
function renderComparison(scenario, { position, conditional }, { baseline, proposed }) {
  const year = Number(scenario.saleDate.slice(0, 4));
  const nextYear = year + 1;
  setText('compare-title', `Your ${year} tax: hold or harvest`);
  renderTaxBars(baseline.tax, proposed.tax);
  setText(
    'compare-intro',
    `Totals after netting your other gains and losses.${
      conditional ? ' The Harvest column assumes the loss is deductible.' : ''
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
        ['Harvest', money(sell)],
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
