/**
 * Sugestão do concurso — LottoMind 3.0.
 *
 * Não existe dezena com maior chance num sorteio equilibrado (cada uma tem 6/60 = 10%).
 * A sugestão é escolhida por COBERTURA: 10 jogos com interseção ≤ 1 entre si
 * (ótimo provado para quadra+ e quina+), reprodutíveis pela semente do concurso.
 */
import { optimizePortfolioV3 } from './optimizer';
import { SINGLE, TOTAL_OUTCOMES, mulberry32 } from './combinatorics';
import { RULES, type LotteryKey } from '../rules';

export type ContestSuggestion = { contest: number; seed: number; lottery: LotteryKey; main: number[]; coverage: number[][];
  quadraPlusCoverage: number | null; note: string };

export function suggestionSeed(lottery: LotteryKey, contest: number, variant = 0): number {
  let h = 2166136261 >>> 0;
  for (const c of `${lottery}:${contest}:${variant}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h | 0;
}

export function contestSuggestion(lottery: LotteryKey, contest: number, variant = 0): ContestSuggestion {
  const seed = suggestionSeed(lottery, contest, variant);
  const rule = RULES[lottery];
  if (lottery === 'megasena') {
    const { bets } = optimizePortfolioV3({ count: 10, objective: 'quadra', seed, steps: 0 });
    return { contest, seed, lottery, main: bets[0], coverage: bets, quadraPlusCoverage: 10 * SINGLE.atLeast4 / TOTAL_OUTCOMES,
      note: '10 jogos sem pares de dezenas repetidos: máxima chance possível de pelo menos uma quadra com 10 apostas (certificado).' };
  }
  const rng = mulberry32(seed);
  const pick = () => {
    if (rule.extra === 'columns') return Array.from({ length: 7 }, () => Math.floor(rng() * 10));
    const u = Array.from({ length: rule.max - rule.min + 1 }, (_, i) => i + rule.min);
    for (let i = 0; i < rule.pick; i++) { const j = i + Math.floor(rng() * (u.length - i)); [u[i], u[j]] = [u[j], u[i]]; }
    return u.slice(0, rule.pick).sort((a, b) => a - b);
  };
  const main = pick();
  return { contest, seed, lottery, main, coverage: [main], quadraPlusCoverage: null, note: 'Escolha uniforme reprodutível: todas as combinações têm a mesma chance.' };
}
