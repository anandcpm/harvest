import { exampleScenario } from './data/example.js';
import { evaluate } from './domain/tax.js';
import { validate } from './domain/validation.js';
import { $ } from './ui/dom.js';
import { clearForm, readScenario, showErrors, writeScenario } from './ui/form.js';
import { renderResults } from './ui/results.js';

/** @typedef {import('./data/example.js').ExampleName} ExampleName */
/** @typedef {import('./domain/types.js').WashSaleStatus} WashSaleStatus */

/** @type {NodeListOf<HTMLInputElement>} */
const washSaleChoices = document.querySelectorAll('input[name="washSale"]');

function render() {
  const scenario = readScenario();
  const errors = validate(scenario);
  const washSale = /** @type {WashSaleStatus} */ (
    [...washSaleChoices].find((choice) => choice.checked)?.value ?? 'unreviewed'
  );
  showErrors(errors);
  const isValid = Object.keys(errors).length === 0;
  renderResults(scenario, isValid ? evaluate(scenario, washSale) : null, washSale);
}

/** A review only covers the sale it was made for, so loading or clearing numbers starts again. */
function resetWashSale() {
  for (const choice of washSaleChoices) choice.checked = choice.value === 'unreviewed';
}

/** Today in the user's own time zone. */
function today() {
  const now = new Date();
  const pad = (/** @type {number} */ value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** @param {ExampleName} [name] */
function loadExample(name) {
  writeScenario(exampleScenario(today(), name));
  resetWashSale();
  render();
}

function showView() {
  const requested = location.hash.slice(1);
  /** @type {NodeListOf<HTMLElement>} */
  const views = document.querySelectorAll('[data-view]');
  const isView = [...views].some((view) => view.dataset.view === requested);
  const current = isView ? requested : 'planner';
  for (const view of views) view.hidden = view.dataset.view !== current;
  for (const link of document.querySelectorAll('.navlinks a')) {
    if (link.getAttribute('href') === `#${current}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  return isView ? current : '';
}

$('planner-form').addEventListener('input', render);
$('planner-form').addEventListener('submit', (event) => event.preventDefault());
$('wash-box').addEventListener('change', render);
$('reset').addEventListener('click', () => loadExample());
$('clear').addEventListener('click', () => {
  clearForm();
  resetWashSale();
  render();
});
for (const button of /** @type {NodeListOf<HTMLElement>} */ (
  document.querySelectorAll('[data-example]')
))
  button.addEventListener('click', () =>
    loadExample(/** @type {ExampleName} */ (button.dataset.example)),
  );
window.addEventListener('hashchange', () => {
  const view = showView();
  if (!view) return;
  window.scrollTo(0, 0);
  /** @type {HTMLElement | null} */ (document.querySelector(`[data-view="${view}"] h1`))?.focus({
    preventScroll: true,
  });
});

showView();
loadExample();
