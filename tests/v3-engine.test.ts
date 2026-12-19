import { describe, it, expect } from 'vitest';
import {
  C, SINGLE, TOTAL_OUTCOMES, PAIR_OVERLAP_4, PAIR_OVERLAP_5, colexRank6, colexUnrank6, outcomesWithHits,
  expandBet, betPrice, mulberry32, randomSextet,
} from '../lib/v3/combinatorics';
import { evaluatePortfolio, bonferroniLower } from '../lib/v3/exact-evaluator';
import { pairPacking, PAIR_PACKING_SIZE, transversalDesign69 } from '../lib/v3/designs';
import { optimizePortfolioV3 } from '../lib/v3/optimizer';
import { runEngine } from '../lib/v3/engine';
import { planPool } from '../lib/v3/pool-planner';
import { seeded } from '../lib/math';
import { coverageAudit } from '../lib/math';
import { RULES } from '../lib/rules';

const U = Array.from({ length: 60 }, (_, i) => i + 1);
const P = (bets: number[][]) => evaluatePortfolio(bets.map(numbers => ({ numbers })));
function randomPortfolio(n: number, seed: number): number[][] {
  const rng = mulberry32(seed), seen = new Set<string>(), out: number[][] = [];
  while (out.length < n) { const s = randomSextet(U, rng); const k = s.join(); if (!seen.has(k)) { seen.add(k); out.push(s); } }
  return out;
}
/** Força bruta: percorre TODOS os 50.063.860 resultados. Referência independente do avaliador. */
function bruteForce(bets: number[][]) {
  const masks = bets.map(b => { let lo = 0, hi = 0; for (const n of b) n <= 30 ? (lo |= 1 << (n - 1)) : (hi |= 1 << (n - 31)); return [lo, hi]; });
  const pc = (x: number) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0xf0f0f0f) * 0x1010101) >>> 24; };
  let q4 = 0, q5 = 0, s6 = 0, two = 0;
  const bit = (n: number): [number, number] => n <= 30 ? [1 << (n - 1), 0] : [0, 1 << (n - 31)];
  for (let a = 1; a <= 55; a++) { const [al, ah] = bit(a);
    for (let b = a + 1; b <= 56; b++) { const [bl, bh] = bit(b); const l2 = al | bl, h2 = ah | bh;
      for (let c = b + 1; c <= 57; c++) { const [cl, ch] = bit(c); const l3 = l2 | cl, h3 = h2 | ch;
        for (let d = c + 1; d <= 58; d++) { const [dl, dh] = bit(d); const l4 = l3 | dl, h4 = h3 | dh;
          for (let e = d + 1; e <= 59; e++) { const [el, eh] = bit(e); const l5 = l4 | el, h5 = h4 | eh;
            for (let f = e + 1; f <= 60; f++) { const [fl, fh] = bit(f); const lo = l5 | fl, hi = h5 | fh;
              let best = 0, prized = 0;
              for (const m of masks) { const h = pc(m[0] & lo) + pc(m[1] & hi); if (h >= 4) prized++; if (h > best) best = h; }
              if (best >= 4) q4++; if (best >= 5) q5++; if (best === 6) s6++; if (prized >= 2) two++;
            } } } } } }
  return { q4, q5, s6, two };
}

describe('Núcleo combinatório exato', () => {
  it('constantes e soma das faixas', () => {
    expect(TOTAL_OUTCOMES).toBe(50063860);
    expect(SINGLE.atLeast4).toBe(21790); expect(SINGLE.atLeast5).toBe(325);
    expect([0, 1, 2, 3, 4, 5, 6].reduce((s, h) => s + outcomesWithHits(6, h), 0)).toBe(TOTAL_OUTCOMES);
    expect(betPrice(7)).toBe(42); expect(betPrice(8)).toBe(168); expect(expandBet([1, 2, 3, 4, 5, 6, 7])).toHaveLength(7);
  });
  it('rank colexicográfico é bijeção', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 2000; i++) { const r = Math.floor(rng() * TOTAL_OUTCOMES); expect(colexRank6(colexUnrank6(r))).toBe(r); }
    expect(colexRank6([55, 56, 57, 58, 59, 60])).toBe(TOTAL_OUTCOMES - 1);
  });
  it('fórmula fechada de sobreposição de pares confere com enumeração', () => {
    for (let k = 0; k <= 5; k++) {
      const A = [1, 2, 3, 4, 5, 6], B = [...A.slice(0, k), ...[50, 51, 52, 53, 54, 55].slice(0, 6 - k)];
      const r = P([A, B]);
      expect(r.favorable.quadraPlus).toBe(2 * 21790 - PAIR_OVERLAP_4[k]);
      expect(r.favorable.quinaPlus).toBe(2 * 325 - PAIR_OVERLAP_5[k]);
    }
  });
  it('seeded(0) da versão 2.3 não degenera mais em sequência constante', () => {
    const r = seeded(0); const xs = [r(), r(), r()];
    expect(new Set(xs).size).toBe(3);
  });
});

describe('Avaliador exato vs força bruta (50.063.860 resultados)', () => {
  it('carteira com sobreposições 0..5 coincide com a enumeração completa', () => {
    const bets = [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 7], [1, 2, 3, 10, 11, 12], [1, 20, 21, 22, 23, 24], [30, 31, 32, 33, 34, 35]];
    const r = P(bets), bf = bruteForce(bets);
    expect(r.favorable.quadraPlus).toBe(bf.q4);
    expect(r.favorable.quinaPlus).toBe(bf.q5);
    expect(r.favorable.sena).toBe(bf.s6);
    expect(r.favorable.twoOrMorePrizes).toBe(bf.two);
  }, 120_000);
  it('detecta soma indevida de eventos sobrepostos', () => {
    const bets = [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 7]];
    const r = P(bets);
    const naive = 2 * SINGLE.atLeast4 / TOTAL_OUTCOMES;
    expect(r.probability.quadraPlus).toBeLessThan(naive);
    expect(naive - r.probability.quadraPlus).toBeCloseTo(PAIR_OVERLAP_4[5] / TOTAL_OUTCOMES, 15);
    // A auditoria 2.3 se recusa a somar quando há sobreposição (retorna null), em vez de errar.
    expect(coverageAudit(RULES.megasena, bets.map(numbers => ({ numbers }))).atLeastQuadraChance).toBeNull();
  });
  it('identidades: E[prêmios] linear, distribuição soma 1, Bonferroni é limite inferior', () => {
    const t = randomPortfolio(60, 11), r = P(t);
    const total = r.prizedBetsDistribution.reduce((s, d) => s + d.outcomes, 0);
    expect(total).toBe(TOTAL_OUTCOMES);
    const expectedPrized = r.prizedBetsDistribution.reduce((s, d) => s + d.k * d.outcomes, 0);
    expect(expectedPrized).toBe(60 * SINGLE.atLeast4);
    expect(bonferroniLower(t).quadraPlus).toBeLessThanOrEqual(r.probability.quadraPlus + 1e-15);
    expect(r.probability.quadraPlus).toBeLessThanOrEqual(r.bounds.booleQuadraPlus);
  });
  it('Monte Carlo independente concorda com o exato (200 apostas, 300 mil sorteios)', () => {
    const t = randomPortfolio(200, 5), r = P(t), rng = mulberry32(77), sets = t.map(b => new Set(b));
    let hits = 0; const N = 300_000;
    for (let i = 0; i < N; i++) { const d = randomSextet(U, rng); if (sets.some(s => d.filter(x => s.has(x)).length >= 4)) hits++; }
    const p = r.probability.quadraPlus, se = Math.sqrt(p * (1 - p) / N);
    expect(Math.abs(hits / N - p)).toBeLessThan(4 * se);
  }, 120_000);
});

describe('Designs e certificados de ótimo', () => {
  it('TD(6,9) e packing de 110 blocos têm interseção par a par ≤ 1', () => {
    expect(transversalDesign69()).toHaveLength(81);
    const b = pairPacking(); expect(b).toHaveLength(PAIR_PACKING_SIZE);
    const r = P(b);
    expect(r.overlap.maxIntersection).toBe(1);
    expect(r.certificates.quadraPlusOptimal).toBe(true);
    expect(r.favorable.quadraPlus).toBe(110 * 21790);
    expect(r.probability.twoOrMorePrizes).toBe(0);
  });
  it('10 apostas sem nenhuma dezena repetida: ótimo certificado (sem falsa melhoria)', () => {
    const bets = Array.from({ length: 10 }, (_, i) => [1, 2, 3, 4, 5, 6].map(x => x + 6 * i));
    const r = P(bets);
    expect(r.certificates.quadraPlusOptimal).toBe(true);
    expect(r.certificates.quinaPlusOptimal).toBe(true);
    const e = runEngine({ count: 10, objective: 'quadra', seed: 1, randomSeeds: 2 });
    expect(e.selected.report.favorable.quadraPlus).toBe(r.favorable.quadraPlus); // ninguém supera o disjunto
  });
  it.each([1, 5, 8, 10, 20, 50, 94, 110])('%i apostas: otimizador atinge o limite de Boole (quadra+ e quina+)', n => {
    const o = optimizePortfolioV3({ count: n, objective: 'quadra', seed: 123 });
    const r = P(o.bets);
    expect(o.trace.energyZero).toBe(true);
    expect(r.certificates.quadraPlusOptimal).toBe(true);
    expect(r.certificates.quinaPlusOptimal).toBe(true);
  });
  it('200 apostas: quina+ ótima provada e quadra+ acima de toda carteira aleatória testada', () => {
    const o = optimizePortfolioV3({ count: 200, objective: 'quadra', seed: 9 });
    const r = P(o.bets);
    expect(r.certificates.quinaPlusOptimal).toBe(true);
    expect(new Set(o.bets.map(b => b.join())).size).toBe(200);
    for (const s of [1, 2, 3]) expect(r.probability.quadraPlus).toBeGreaterThan(P(randomPortfolio(200, s)).probability.quadraPlus);
    // Limite inferior por contagem: ≥ 1.230 pares de apostas com 2 dezenas em comum.
    expect(r.overlap.histogram[2] + 3 * r.overlap.histogram[3]).toBeGreaterThanOrEqual(1230);
  }, 60_000);
  it('mesma semente ⇒ mesma carteira; respeita universo restrito', () => {
    const a = optimizePortfolioV3({ count: 30, objective: 'quina', seed: 42, universe: U.slice(0, 25) });
    const b = optimizePortfolioV3({ count: 30, objective: 'quina', seed: 42, universe: U.slice(0, 25) });
    expect(a.bets).toEqual(b.bets);
    expect(a.bets.flat().every(n => n <= 25)).toBe(true);
  });
});

describe('Motor 3.0 e bolão', () => {
  it('seleção nunca perde para candidatas e Sena empata entre carteiras distintas', () => {
    const e = runEngine({ count: 20, objective: 'quadra', seed: 7, randomSeeds: 3 });
    for (const c of e.candidates) {
      expect(e.selected.report.favorable.quadraPlus).toBeGreaterThanOrEqual(c.report.favorable.quadraPlus);
      expect(c.report.favorable.sena).toBe(20);
    }
    expect(e.gain.quadraAbsPoints).toBeGreaterThanOrEqual(0);
  });
  it('orçamento converte em apostas pelo preço oficial', () => {
    const e = runEngine({ budget: 100, objective: 'quina', seed: 3, randomSeeds: 1, includeLegacy: false });
    expect(e.input.count).toBe(16); expect(e.selected.report.cost).toBe(96);
    const s = runEngine({ budget: 100, pick: 7, objective: 'quadra', seed: 3, randomSeeds: 1 });
    expect(s.input.count).toBe(2); expect(s.selected.report.sextets).toBe(14);
  });
  it('bolão 10 × R$120: 200 simples; Bolão Caixa com 10 cotas é inválido para 6 dezenas e válido para 7', () => {
    const p = planPool(10, 120);
    expect(p.budget).toBe(1200);
    const self6 = p.options.find(o => o.id === 'self-6')!; expect(self6.bets).toBe(200); expect(self6.cost).toBe(1200);
    const caixa6 = p.options.find(o => o.id === 'caixa-6')!; expect(caixa6.officialQuotaCompliant).toBe(false);
    const caixa7 = p.options.find(o => o.id === 'caixa-7')!; expect(caixa7.bets).toBe(28); expect(caixa7.officialQuotaCompliant).toBe(true);
  });
  it('apostas múltiplas: mesma Sena por combinação, menos chance de algum prêmio', () => {
    const six = P(optimizePortfolioV3({ count: 21, objective: 'quadra', seed: 1 }).bets);
    const seven = P(optimizePortfolioV3({ count: 3, pick: 7, objective: 'quadra', seed: 1 }).bets);
    expect(six.sextets).toBe(seven.sextets);
    expect(six.favorable.sena).toBe(seven.favorable.sena);
    expect(six.probability.quadraPlus).toBeGreaterThan(seven.probability.quadraPlus);
    expect(seven.probability.twoOrMorePrizes).toBeGreaterThan(six.probability.twoOrMorePrizes);
  });
  it('rejeita apostas de 7 dezenas que repetem um sextetos', () => {
    expect(() => P([[1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 8]])).toThrow(/repetida/);
  });
  it('C() confere em limites', () => { expect(C(60, 6)).toBe(50063860); expect(C(20, 6)).toBe(38760); });
});
