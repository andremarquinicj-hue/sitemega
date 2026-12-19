import { snapshot } from '../lib/v3/history-repair';
import { randomnessTests } from '../lib/v3/randomness';
import { runPredictionLab } from '../lib/v3/prediction-lab';
import { optimizePortfolioV3 } from '../lib/v3/optimizer';
import { evaluatePortfolio } from '../lib/v3/exact-evaluator';
import { planPool } from '../lib/v3/pool-planner';
import { randomCoverage, upperQuadra } from '../lib/v3/coverage';

const history = snapshot();
const started = Date.now();
const results = planPool(15, 150, [6, 7, 8, 9, 10])
  .options.filter((o) => o.mode === 'bolao-caixa')
  .map((o) => {
    const t = Date.now();
    const opt = optimizePortfolioV3({
      seed: 3100,
      count: o.bets,
      pick: o.pick,
      objective: 'quadra',
      avoidPopular: o.pick === 6,
    });
    const generationMs = Date.now() - t;
    const r = evaluatePortfolio(opt.bets.map((numbers) => ({ numbers })));
    return {
      pick: o.pick,
      count: o.bets,
      cost: o.cost,
      official: o.officialQuotaCompliant,
      receipts: o.receipts.map((x) => x.bets),
      generationMs,
      ms: Date.now() - t,
      ...r.probability,
      counts: r.favorable,
      flags: opt.trace.popularBets,
    };
  });
console.log(
  JSON.stringify(
    { results, random: randomCoverage(375), upper: upperQuadra(375), elapsedMs: Date.now() - started },
    null,
    2,
  ),
);
for (const rows of [history.slice(0, 2365), history]) {
  const t = Date.now(),
    tests = randomnessTests(rows),
    lab = runPredictionLab(rows);
  console.log(JSON.stringify({ tests, lab, elapsedMs: Date.now() - t }));
}

// Exploração de rateio, sem usar os números sorteados para prever o próximo.
import rates from '../data/mega-rateios-2955-3099.json';
import { TOTAL_OUTCOMES as M } from '../lib/v3/combinatorics';
const groups = [0, 1, 2, 3, 4, 5, 6].map((low) => {
  const rows = rates.slice(1).filter(([id]) => history[id - 1].numbers.filter((x) => x <= 31).length === low);
  const simple = rows.reduce((s, r) => s + r[1] / 6, 0);
  return {
    low,
    draws: rows.length,
    observedQuina: rows.reduce((s, r) => s + r[3], 0),
    expectedQuina: (simple * 324) / M,
  };
});
console.log({ groups });
for (const ratio of [0.9, 1, 1.1]) {
  const lambda = (rates[0][1] / 6 / M) * ratio;
  const evSena = (((1e9 * 375) / M) * -Math.expm1(-lambda)) / lambda;
  console.log({ ratio, lambda, evSena });
}
