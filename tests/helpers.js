import { exampleScenario } from '../src/data/example.js';

export const TODAY = '2026-12-30';

/**
 * One share of a holding that realizes the given gain or loss, so tests can state results in
 * dollars. Everything else starts at zero, single filer, 24% ordinary and 15% long-term rates.
 */
export function scenarioWith({ result, character = 'long', lot = {}, ...rest }) {
  const base = exampleScenario(TODAY, 'noGains');
  return {
    ...base,
    sharesToSell: 1,
    ...rest,
    lot: {
      ...base.lot,
      shares: 1,
      adjustedBasisPerShare: 20_000,
      currentPrice: 20_000 + result,
      acquiredOn: character === 'long' ? '2024-01-10' : '2026-06-10',
      ...lot,
    },
  };
}
