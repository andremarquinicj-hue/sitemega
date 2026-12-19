import { describe, it, expect } from 'vitest';
import { popularity, POPULAR_THRESHOLD } from '../lib/v3/popularity';
import { optimizePortfolioV3 } from '../lib/v3/optimizer';
import { evaluatePortfolio } from '../lib/v3/exact-evaluator';

const ev = (b: number[][]) => evaluatePortfolio(b.map(numbers => ({ numbers })));
describe('Anti-divisão', () => {
  it('marca padrões populares e aceita combinações comuns sem padrão', () => {
    expect(popularity([1, 2, 3, 4, 5, 6]).score).toBeGreaterThanOrEqual(POPULAR_THRESHOLD);
    expect(popularity([5, 10, 15, 20, 25, 30]).score).toBeGreaterThanOrEqual(POPULAR_THRESHOLD);
    expect(popularity([7, 14, 21, 28, 3, 9]).score).toBeGreaterThanOrEqual(POPULAR_THRESHOLD); // progressão de 4
    expect(popularity([3, 19, 27, 38, 46, 52]).score).toBeLessThan(POPULAR_THRESHOLD);
    expect(popularity([3, 19, 27, 38, 46, 52], { lastDraw: [3, 19, 1, 2, 4, 5] }).score).toBeGreaterThanOrEqual(POPULAR_THRESHOLD);
  });
  it('remove apostas populares sem perder cobertura (50 jogos: ótimo certificado mantido)', () => {
    const o = optimizePortfolioV3({ count: 50, objective: 'quadra', seed: 4, avoidPopular: {} });
    expect(o.trace.popularBets).toBe(0);
    expect(o.bets.every(b => popularity(b).score < POPULAR_THRESHOLD)).toBe(true);
    const r = ev(o.bets);
    expect(r.certificates.quadraPlusOptimal).toBe(true);
  }, 60_000);
});
