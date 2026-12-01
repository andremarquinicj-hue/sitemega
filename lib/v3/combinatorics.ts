/**
 * LottoMind AI 3.0 — núcleo combinatório exato da Mega-Sena (6 de 60).
 *
 * Tudo aqui é aritmética inteira exata: nenhuma função usa histórico de
 * sorteios, e nenhuma probabilidade é estimada por Monte Carlo.
 */
export const ENGINE_VERSION = '3.0.0';
export const UNIVERSE = 60;
export const DRAWN = 6;

/** Tabela de coeficientes binomiais C(n,k), 0<=n<=60, 0<=k<=20 (inteiros exatos < 2^53). */
export const BINOM: number[][] = (() => {
  const t: number[][] = Array.from({ length: UNIVERSE + 1 }, () => Array(21).fill(0));
  for (let n = 0; n <= UNIVERSE; n++) {
    t[n][0] = 1;
    for (let k = 1; k <= Math.min(n, 20); k++) t[n][k] = t[n - 1][k - 1] + (k <= n - 1 ? t[n - 1][k] : 0);
  }
  return t;
})();
export function C(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || n < 0 || k > n) return 0;
  if (n <= UNIVERSE && k <= 20) return BINOM[n][k];
  let r = 1;
  for (let j = 1; j <= Math.min(k, n - k); j++) r = (r * (n - j + 1)) / j;
  return Math.round(r);
}

/** Espaço amostral: 50.063.860 resultados equiprováveis. */
export const TOTAL_OUTCOMES = C(60, 6);

/** Quantidade de resultados com exatamente h acertos para um volante de m dezenas. */
export function outcomesWithHits(m: number, h: number): number {
  return C(m, h) * C(UNIVERSE - m, DRAWN - h);
}

/** Contagens para UMA aposta simples (6 dezenas). */
export const SINGLE = {
  exactly4: outcomesWithHits(6, 4), // 21.465
  exactly5: outcomesWithHits(6, 5), // 324
  six: 1,
  atLeast4: outcomesWithHits(6, 4) + outcomesWithHits(6, 5) + 1, // 21.790
  atLeast5: outcomesWithHits(6, 5) + 1, // 325
} as const;

/**
 * Número de resultados em que DOIS sextetos com |A∩B| = k obtêm, ambos,
 * pelo menos `minHits` acertos. Fórmula fechada (sem enumeração):
 * o sorteio escolhe i dezenas de A∩B, a de A\B, b de B\A e o do restante.
 * Esse termo é exatamente o 2º termo de Bonferroni da união.
 */
export function pairOverlap(k: number, minHits: 4 | 5 | 6): number {
  if (k < 0 || k > 6) throw Error('Interseção inválida.');
  const onlyA = 6 - k, onlyB = 6 - k, rest = UNIVERSE - 12 + k;
  let total = 0;
  for (let i = 0; i <= k; i++)
    for (let a = 0; a <= onlyA; a++)
      for (let b = 0; b <= onlyB; b++) {
        const o = DRAWN - i - a - b;
        if (o < 0 || o > rest) continue;
        if (i + a < minHits || i + b < minHits) continue;
        total += C(k, i) * C(onlyA, a) * C(onlyB, b) * C(rest, o);
      }
  return total;
}
export const PAIR_OVERLAP_4 = [0, 1, 2, 3, 4, 5, 6].map(k => pairOverlap(k, 4));
export const PAIR_OVERLAP_5 = [0, 1, 2, 3, 4, 5, 6].map(k => pairOverlap(k, 5));

/** Rank colexicográfico de um sextetos ordenado (dezenas 1..60) em [0, C(60,6)). */
export function colexRank6(s: ArrayLike<number>): number {
  return BINOM[s[0] - 1][1] + BINOM[s[1] - 1][2] + BINOM[s[2] - 1][3] +
    BINOM[s[3] - 1][4] + BINOM[s[4] - 1][5] + BINOM[s[5] - 1][6];
}
/** Inverso de colexRank6. */
export function colexUnrank6(rank: number): number[] {
  const out = Array(6).fill(0);
  let r = rank;
  for (let k = 6; k >= 1; k--) {
    let x = k - 1;
    while (BINOM[x + 1][k] <= r) x++;
    out[k - 1] = x + 1;
    r -= BINOM[x][k];
  }
  return out;
}

export function validateBet(numbers: readonly number[], minPick = 6, maxPick = 20): number[] {
  if (!Array.isArray(numbers)) throw Error('Aposta inválida.');
  const s = [...numbers].sort((a, b) => a - b);
  if (s.length < minPick || s.length > maxPick) throw Error(`Cada aposta deve ter de ${minPick} a ${maxPick} dezenas.`);
  if (s.some(n => !Number.isInteger(n) || n < 1 || n > UNIVERSE) || new Set(s).size !== s.length)
    throw Error('Aposta com dezenas inválidas ou repetidas.');
  return s;
}

/** Expande uma aposta de m dezenas nas C(m,6) apostas simples equivalentes (regra oficial). */
export function expandBet(numbers: readonly number[]): number[][] {
  const s = validateBet(numbers);
  if (s.length === 6) return [s];
  const out: number[][] = [];
  const cur: number[] = [];
  const walk = (start: number) => {
    if (cur.length === 6) { out.push(cur.slice()); return; }
    for (let i = start; i <= s.length - (6 - cur.length); i++) { cur.push(s[i]); walk(i + 1); cur.pop(); }
  };
  walk(0);
  return out;
}

/** Preço oficial de referência (Caixa, 2026): R$ 6,00 × C(m,6). */
export const SIMPLE_PRICE = 6;
export function betPrice(m: number, unit = SIMPLE_PRICE): number {
  if (!Number.isInteger(m) || m < 6 || m > 20) throw Error('A Mega-Sena aceita de 6 a 20 dezenas.');
  return unit * C(m, 6);
}

/** Bitmask de 60 bits em dois inteiros de 30 bits (sem BigInt, rápido em V8). */
export function maskOf(numbers: readonly number[]): [number, number] {
  let lo = 0, hi = 0;
  for (const n of numbers) { if (n <= 30) lo |= 1 << (n - 1); else hi |= 1 << (n - 31); }
  return [lo, hi];
}
export function popcount(x: number): number {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
export function intersectionSize(a: readonly number[], b: readonly number[]): number {
  const sb = new Set(b); let k = 0; for (const x of a) if (sb.has(x)) k++; return k;
}

/** PRNG reprodutível (mulberry32). Diferente de xorshift, semente 0 não degenera. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffleInPlace<T>(a: T[], rng: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function randomSextet(universe: readonly number[], rng: () => number): number[] {
  const a = universe.slice();
  for (let i = 0; i < 6; i++) { const j = i + Math.floor(rng() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, 6).sort((x, y) => x - y);
}
