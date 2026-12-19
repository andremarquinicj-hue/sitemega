/**
 * Avaliador EXATO de carteiras da Mega-Sena — LottoMind AI 3.0.
 *
 * Para cada aposta simples equivalente enumera os 21.790 resultados (de 50.063.860)
 * em que ela acerta 4, 5 ou 6 dezenas. Cada evento é codificado como
 * (rank do resultado × 4 + faixa) num Uint32Array, ordenado numericamente e
 * percorrido em blocos do mesmo resultado. Assim obtemos, sem aproximação:
 *   - P(pelo menos uma quadra+), P(pelo menos uma quina+), P(Sena);
 *   - a distribuição completa do NÚMERO de apostas premiadas por sorteio;
 *   - P(múltiplas premiações).
 * Nada é somado como se os eventos fossem disjuntos: a união é contada
 * resultado a resultado, e a soma ingênua (Boole) só aparece como LIMITE.
 */
import {
  C,
  PAIR_OVERLAP_4,
  PAIR_OVERLAP_5,
  SINGLE,
  SIMPLE_PRICE,
  TOTAL_OUTCOMES,
  BINOM,
  expandBet,
  maskOf,
  popcount,
  validateBet,
  ENGINE_VERSION,
} from './combinatorics';

import { upperQuadra, randomCoverage } from './coverage';
export const MAX_EXACT_SEXTETS = 2000;

export type TierDistribution = { k: number; outcomes: number; probability: number }[];
export type ExactPortfolioReport = {
  engineVersion: string;
  bets: number;
  sextets: number;
  distinctNumbers: number;
  cost: number;
  method: 'exact-enumeration';
  outcomesSpace: number;
  favorable: {
    quadraPlus: number;
    quinaPlus: number;
    sena: number;
    anyPrize: number;
    twoOrMorePrizes: number;
  };
  probability: {
    quadraPlus: number; // ≥1 aposta com 4, 5 ou 6 acertos (≥1 prêmio de qualquer faixa)
    quinaPlus: number;
    sena: number;
    exactQuadraAtLeastOne: number; // ≥1 aposta com EXATAMENTE 4 acertos
    twoOrMorePrizes: number;
    noPrize: number;
  };
  expected: { quadraPrizes: number; quinaPrizes: number; senaPrizes: number };
  /** P(exatamente k apostas simples equivalentes premiadas, qualquer faixa). */
  prizedBetsDistribution: TierDistribution;
  bounds: {
    upperQuadraPlus: number;
    randomQuadraPlus: number;
    booleQuadraPlus: number;
    booleQuinaPlus: number;
    quadraGapToBoole: number;
    quinaGapToBoole: number;
  };
  overlap: { histogram: number[]; maxIntersection: number; pairs: number };
  certificates: {
    quadraPlusOptimal: boolean;
    quinaPlusOptimal: boolean;
    senaOptimal: boolean;
    reason: string[];
  };
  elapsedMs: number;
};

function rank6(a: number, b: number, c: number, d: number, e: number, f: number): number {
  return (
    BINOM[a - 1][1] + BINOM[b - 1][2] + BINOM[c - 1][3] + BINOM[d - 1][4] + BINOM[e - 1][5] + BINOM[f - 1][6]
  );
}

/** Escreve os eventos (rank*4+faixa) de um sextetos ordenado em `out` a partir de `offset`. */
function emitEvents(t: number[], out: Uint32Array, offset: number): number {
  const inT = new Uint8Array(61);
  for (const x of t) inT[x] = 1;
  const outside: number[] = [];
  for (let n = 1; n <= 60; n++) if (!inT[n]) outside.push(n);
  const buf = new Array<number>(6);
  let p = offset;
  // Exatamente 4 acertos: 4 de T (C(6,4)=15) e 2 de fora (C(54,2)=1431).
  for (let s1 = 0; s1 < 6; s1++)
    for (let s2 = s1 + 1; s2 < 6; s2++) {
      const four: number[] = [];
      for (let i = 0; i < 6; i++) if (i !== s1 && i !== s2) four.push(t[i]);
      for (let i = 0; i < 54; i++) {
        const o1 = outside[i];
        for (let j = i + 1; j < 54; j++) {
          const o2 = outside[j];
          // merge de 'four' (ordenado) com o1<o2
          let fi = 0,
            k = 0,
            oi = 0;
          const os = [o1, o2];
          while (k < 6) {
            if (oi < 2 && (fi >= 4 || os[oi] < four[fi])) buf[k++] = os[oi++];
            else buf[k++] = four[fi++];
          }
          out[p++] = rank6(buf[0], buf[1], buf[2], buf[3], buf[4], buf[5]) * 4;
        }
      }
    }
  // Exatamente 5 acertos.
  for (let s = 0; s < 6; s++) {
    const five: number[] = [];
    for (let i = 0; i < 6; i++) if (i !== s) five.push(t[i]);
    for (const o of outside) {
      let fi = 0,
        k = 0,
        used = false;
      while (k < 6) {
        if (!used && (fi >= 5 || o < five[fi])) {
          buf[k++] = o;
          used = true;
        } else buf[k++] = five[fi++];
      }
      out[p++] = rank6(buf[0], buf[1], buf[2], buf[3], buf[4], buf[5]) * 4 + 1;
    }
  }
  // Sena.
  out[p++] = rank6(t[0], t[1], t[2], t[3], t[4], t[5]) * 4 + 2;
  return p;
}

export type BetInput = { numbers: readonly number[] };

/** Converte apostas de 6 a 20 dezenas nas apostas simples equivalentes. Rejeita duplicatas. */
export function toSextets(bets: readonly BetInput[]): number[][] {
  const out: number[][] = [];
  const seen = new Set<string>();
  for (const b of bets)
    for (const s of expandBet(validateBet(b.numbers))) {
      const key = s.join(',');
      if (seen.has(key))
        throw Error(
          `Combinação simples repetida na carteira (${key}). Apostas que repetem o mesmo sextetos não aumentam a cobertura.`,
        );
      seen.add(key);
      out.push(s);
    }
  return out;
}

export function overlapProfile(sextets: number[][]): {
  histogram: number[];
  maxIntersection: number;
  pairs: number;
} {
  const masks = sextets.map(maskOf);
  const histogram = Array(7).fill(0);
  let max = 0;
  for (let i = 0; i < masks.length; i++)
    for (let j = 0; j < i; j++) {
      const k = popcount(masks[i][0] & masks[j][0]) + popcount(masks[i][1] & masks[j][1]);
      histogram[k]++;
      if (k > max) max = k;
    }
  return { histogram, maxIntersection: max, pairs: (masks.length * (masks.length - 1)) / 2 };
}

/** Avaliação exata de uma carteira. `cost` opcional (para apostas múltiplas, R$6·C(m,6)). */
export function evaluatePortfolio(
  bets: readonly BetInput[],
  options: { unitPrice?: number } = {},
): ExactPortfolioReport {
  const t0 = Date.now();
  if (!Array.isArray(bets) || bets.length < 1) throw Error('Informe pelo menos uma aposta.');
  if (bets.reduce((a, b) => a + C(validateBet(b.numbers).length, 6), 0) > MAX_EXACT_SEXTETS)
    throw Error('Limite de 2000 combinações simples por avaliação.');
  const sextets = toSextets(bets);
  const n = sextets.length;
  if (n > MAX_EXACT_SEXTETS)
    throw Error(
      `A avaliação exata aceita até ${MAX_EXACT_SEXTETS} apostas simples equivalentes por execução.`,
    );
  const events = new Uint32Array(n * SINGLE.atLeast4);
  let p = 0;
  for (const s of sextets) p = emitEvents(s, events, p);
  events.sort();
  let quadraPlus = 0,
    quinaPlus = 0,
    sena = 0,
    two = 0,
    exactQuadra = 0;
  const dist: number[] = Array(n + 1).fill(0);
  for (let i = 0; i < events.length;) {
    const rank = events[i] >>> 2;
    let c4 = 0,
      c5 = 0,
      c6 = 0,
      j = i;
    while (j < events.length && events[j] >>> 2 === rank) {
      const tier = events[j] & 3;
      if (tier === 0) c4++;
      else if (tier === 1) c5++;
      else c6++;
      j++;
    }
    const total = c4 + c5 + c6;
    quadraPlus++;
    if (c5 + c6 > 0) quinaPlus++;
    if (c6 > 0) sena++;
    if (c4 > 0) exactQuadra++;
    if (total >= 2) two++;
    dist[total]++;
    i = j;
  }
  dist[0] = TOTAL_OUTCOMES - quadraPlus;
  const prob = (x: number) => x / TOTAL_OUTCOMES;
  const booleQ = Math.min(1, (n * SINGLE.atLeast4) / TOTAL_OUTCOMES);
  const booleQi = Math.min(1, (n * SINGLE.atLeast5) / TOTAL_OUTCOMES);
  const overlap = overlapProfile(sextets);
  const reason: string[] = [];
  const quadraOpt = quadraPlus === n * SINGLE.atLeast4;
  const quinaOpt = quinaPlus === n * SINGLE.atLeast5;
  if (quadraOpt)
    reason.push(
      `Quadra+: a união dos eventos iguala o limite de Boole (${n}×21.790 resultados); nenhuma carteira com ${n} apostas simples pode superá-la. Equivale a toda interseção entre apostas ser ≤ 1 dezena.`,
    );
  if (quinaOpt)
    reason.push(
      `Quina+: a união iguala o limite de Boole (${n}×325); ótimo provado. Equivale a toda interseção entre apostas ser ≤ 3 dezenas.`,
    );
  reason.push(
    `Sena: ${n} combinações distintas ⇒ probabilidade ${n}/50.063.860, idêntica para QUALQUER carteira de ${n} combinações distintas.`,
  );
  const unit = options.unitPrice ?? SIMPLE_PRICE;
  return {
    engineVersion: ENGINE_VERSION,
    bets: bets.length,
    sextets: n,
    distinctNumbers: new Set(sextets.flat()).size,
    cost: bets.reduce((s, b) => s + unit * C(b.numbers.length, 6), 0),
    method: 'exact-enumeration',
    outcomesSpace: TOTAL_OUTCOMES,
    favorable: { quadraPlus, quinaPlus, sena, anyPrize: quadraPlus, twoOrMorePrizes: two },
    probability: {
      quadraPlus: prob(quadraPlus),
      quinaPlus: prob(quinaPlus),
      sena: prob(sena),
      exactQuadraAtLeastOne: prob(exactQuadra),
      twoOrMorePrizes: prob(two),
      noPrize: prob(TOTAL_OUTCOMES - quadraPlus),
    },
    expected: {
      quadraPrizes: (n * SINGLE.exactly4) / TOTAL_OUTCOMES,
      quinaPrizes: (n * SINGLE.exactly5) / TOTAL_OUTCOMES,
      senaPrizes: n / TOTAL_OUTCOMES,
    },
    prizedBetsDistribution: dist
      .map((outcomes, k) => ({ k, outcomes, probability: prob(outcomes) }))
      .filter((x) => x.outcomes > 0),
    bounds: {
      upperQuadraPlus: upperQuadra(n) / TOTAL_OUTCOMES,
      randomQuadraPlus: randomCoverage(n),
      booleQuadraPlus: booleQ,
      booleQuinaPlus: booleQi,
      quadraGapToBoole: booleQ - prob(quadraPlus),
      quinaGapToBoole: booleQi - prob(quinaPlus),
    },
    overlap,
    certificates: { quadraPlusOptimal: quadraOpt, quinaPlusOptimal: quinaOpt, senaOptimal: true, reason },
    elapsedMs: Date.now() - t0,
  };
}

/**
 * Estimativa rápida da união de quadra+ pelos dois primeiros termos de
 * Bonferroni (limite INFERIOR garantido): n·21.790 − Σ pares overlap(k).
 * Usada pelo otimizador; o resultado final é sempre recalculado exatamente.
 */
export function bonferroniLower(sextets: number[][]): { quadraPlus: number; quinaPlus: number } {
  const prof = overlapProfile(sextets);
  let q4 = sextets.length * SINGLE.atLeast4,
    q5 = sextets.length * SINGLE.atLeast5;
  prof.histogram.forEach((count, k) => {
    q4 -= count * PAIR_OVERLAP_4[k];
    q5 -= count * PAIR_OVERLAP_5[k];
  });
  return { quadraPlus: Math.max(0, q4) / TOTAL_OUTCOMES, quinaPlus: Math.max(0, q5) / TOTAL_OUTCOMES };
}
