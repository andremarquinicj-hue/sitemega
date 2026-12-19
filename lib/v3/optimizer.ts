/**
 * Otimizador de carteiras — LottoMind AI 3.0 Scientific Optimization Engine.
 *
 * Função-objetivo: soma, sobre todos os PARES de apostas, do número exato de
 * resultados em que ambas premiariam (2º termo de Bonferroni). Para apostas
 * simples, minimizar essa soma maximiza um limite inferior garantido da união
 * de quadra+/quina+; quando a soma chega a zero, a carteira atinge o limite de
 * Boole e é ÓTIMA (certificado matemático). O resultado final é sempre
 * reavaliado pelo avaliador exato (exact-evaluator.ts).
 *
 * Método: construção algébrica (packing de 110 blocos, ver designs.ts) seguida de
 * recozimento simulado com movimentos de troca de uma dezena e avaliação
 * incremental O(N) por movimento. Determinístico para a mesma semente.
 */
import {
  C,
  PAIR_OVERLAP_4,
  PAIR_OVERLAP_5,
  mulberry32,
  shuffleInPlace,
  randomSextet,
  ENGINE_VERSION,
} from './combinatorics';
import { design375, pairPacking, relabel, PAIR_PACKING_SIZE } from './designs';
import { popularity, POPULAR_THRESHOLD, type PopularityContext } from './popularity';

export type Objective = 'quadra' | 'quina' | 'sena';
export type OptimizerOptions = {
  count: number; // quantidade de apostas
  pick?: number; // dezenas por aposta (6..10)
  objective: Objective;
  seed: number;
  universe?: number[]; // dezenas permitidas (concentração); padrão 1..60
  steps?: number; // movimentos de recozimento
  restarts?: number;
  start?: 'design' | 'random';
  /** Filtro anti-divisão: penaliza combinações com perfil popular (não altera probabilidades). */
  avoidPopular?: PopularityContext | boolean;
};
export type OptimizerTrace = {
  algorithm: 'design+simulated-annealing' | 'cyclic';
  version: string;
  seed: number;
  steps: number;
  restarts: number;
  start: 'design' | 'random';
  initialEnergy: number;
  finalEnergy: number;
  acceptedMoves: number;
  energyZero: boolean; // ⇒ limite de Boole atingido (ótimo provado) para o objetivo principal
  note: string;
  popularBets?: number; // apostas que ainda têm perfil popular (0 = filtro cumprido)
};

/**
 * Peso por par de apostas de m dezenas com interseção j: soma de overlap(k)
 * sobre todos os pares de sextetos equivalentes. Infinity = sextetos repetidos.
 */
export function pairWeights(m: number, objective: Objective): number[] {
  const w4 = PAIR_OVERLAP_4,
    w5 = PAIR_OVERLAP_5;
  const base = (k: number) => (objective === 'quina' ? w5[k] * 1e6 + w4[k] : w4[k] * 1e3 + w5[k]);
  const out: number[] = [];
  for (let j = 0; j <= m; j++) {
    if (2 * m - j > 60) {
      out.push(0);
      continue;
    }
    // Representantes: A = {1..m}, B = {m-j+1 .. 2m-j}
    const A = Array.from({ length: m }, (_, i) => i + 1),
      B = Array.from({ length: m }, (_, i) => m - j + 1 + i);
    const subs = (s: number[]) => {
      const r: number[][] = [];
      const cur: number[] = [];
      const go = (st: number) => {
        if (cur.length === 6) {
          r.push(cur.slice());
          return;
        }
        for (let i = st; i <= s.length - (6 - cur.length); i++) {
          cur.push(s[i]);
          go(i + 1);
          cur.pop();
        }
      };
      go(0);
      return r;
    };
    const SA = subs(A),
      SB = subs(B).map((x) => new Set(x));
    let total = 0,
      dup = false;
    for (const a of SA)
      for (const b of SB) {
        let k = 0;
        for (const x of a) if (b.has(x)) k++;
        if (k === 6) dup = true;
        total += base(k);
      }
    out.push(dup ? Infinity : total);
  }
  return out;
}

class State {
  n: number;
  m: number;
  bets: number[][];
  member: Uint8Array[]; // member[i][x]=1 se x ∈ aposta i
  K: Uint8Array; // interseções N×N
  energy = 0;
  constructor(
    bets: number[][],
    public W: number[],
    public penalty: (b: number[]) => number = () => 0,
  ) {
    this.n = bets.length;
    this.m = bets[0].length;
    this.bets = bets.map((b) => b.slice());
    this.member = this.bets.map((b) => {
      const a = new Uint8Array(61);
      for (const x of b) a[x] = 1;
      return a;
    });
    this.K = new Uint8Array(this.n * this.n);
    for (let i = 0; i < this.n; i++)
      for (let j = 0; j < i; j++) {
        let k = 0;
        for (const x of this.bets[i]) if (this.member[j][x]) k++;
        this.K[i * this.n + j] = this.K[j * this.n + i] = k;
        this.energy += W[k];
      }
    for (const b of this.bets) this.energy += penalty(b);
  }
  /** Variação da penalidade de popularidade ao trocar x por y na aposta i. */
  penaltyDelta(i: number, x: number, y: number): number {
    const b = this.bets[i];
    const before = this.penalty(b);
    const nb = b.map((v) => (v === x ? y : v));
    return this.penalty(nb) - before;
  }
  delta(i: number, x: number, y: number): number {
    let d = 0;
    const n = this.n,
      W = this.W,
      K = this.K;
    for (let s = 0; s < n; s++) {
      if (s === i) continue;
      const ms = this.member[s];
      const k = K[i * n + s],
        k2 = k - ms[x] + ms[y];
      if (k2 !== k) {
        const w = W[k2];
        if (w === Infinity) return Infinity;
        d += w - W[k];
      }
    }
    return d;
  }
  apply(i: number, x: number, y: number, d: number) {
    const n = this.n,
      K = this.K;
    for (let s = 0; s < n; s++) {
      if (s === i) continue;
      const ms = this.member[s];
      const k2 = K[i * n + s] - ms[x] + ms[y];
      K[i * n + s] = K[s * n + i] = k2;
    }
    this.member[i][x] = 0;
    this.member[i][y] = 1;
    const b = this.bets[i];
    b[b.indexOf(x)] = y;
    b.sort((p, q) => p - q);
    this.energy += d;
  }
}

function distinctRandomBets(
  count: number,
  m: number,
  universe: number[],
  rng: () => number,
  existing: number[][] = [],
): number[][] {
  const seen = new Set(existing.map((b) => b.join(',')));
  const out = existing.map((b) => b.slice());
  let guard = 0;
  while (out.length < count) {
    if (++guard > count * 1000)
      throw Error(
        'Não foi possível formar a carteira sem repetir sextetos. Amplie o universo ou reduza a quantidade.',
      );
    const pool = universe.slice();
    shuffleInPlace(pool, rng);
    const b = m === 6 ? randomSextet(universe, rng) : pool.slice(0, m).sort((x, y) => x - y);
    const key = b.join(',');
    if (!seen.has(key) && (m === 6 || out.every((t) => t.filter((x) => b.includes(x)).length < 6))) {
      seen.add(key);
      out.push(b);
    }
  }
  return out;
}

export function optimizePortfolioV3(o: OptimizerOptions): { bets: number[][]; trace: OptimizerTrace } {
  const m = o.pick ?? 6;
  const universe = [...new Set(o.universe ?? Array.from({ length: 60 }, (_, i) => i + 1))].sort(
    (a, b) => a - b,
  );
  if (!Number.isInteger(o.count) || o.count < 1 || o.count > 1000)
    throw Error('Quantidade de apostas deve ficar entre 1 e 1000.');
  if (!Number.isInteger(m) || m < 6 || m > 10) throw Error('O otimizador aceita apostas de 6 a 10 dezenas.');
  if (universe.length < m || universe.some((x) => !Number.isInteger(x) || x < 1 || x > 60))
    throw Error('Universo de dezenas inválido.');
  if (
    C(universe.length, 6) < o.count * C(m, 6) ||
    (o.count > 1 && 2 * m - universe.length >= 6) ||
    C(universe.length, m) < o.count
  )
    throw Error('O universo escolhido não comporta tantas apostas distintas.');
  if (!Number.isInteger(o.seed)) throw Error('Semente inválida.');
  const rng = mulberry32(o.seed);
  const W = pairWeights(m, o.objective === 'sena' ? 'quadra' : o.objective);
  const fullUniverse = universe.length === 60;
  const start: 'design' | 'random' = o.start ?? (fullUniverse ? 'design' : 'random');
  if (
    fullUniverse &&
    start === 'design' &&
    (((m === 7 || m === 8) && o.count <= 57) || ((m === 9 || m === 10) && m * o.count <= 60))
  ) {
    // Conjunto de diferenças perfeito: 28 distâncias distintas módulo 57.
    const rows =
      m <= 8
        ? Array.from({ length: 57 }, (_, t) =>
            [0, 1, 3, 13, 32, 36, 43, 52].slice(0, m).map((x) => ((x + t) % 57) + 1),
          )
        : Array.from({ length: o.count }, (_, i) => universe.slice(i * m, i * m + m));
    const bets = relabel(shuffleInPlace(rows, rng).slice(0, o.count), shuffleInPlace(universe.slice(), rng));
    return {
      bets,
      trace: {
        algorithm: 'cyclic',
        version: ENGINE_VERSION,
        seed: o.seed,
        steps: 0,
        restarts: 0,
        start,
        initialEnergy: 0,
        finalEnergy: 0,
        energyZero: true,
        acceptedMoves: 0,
        note: 'Eventos de quadra+ de volantes diferentes são disjuntos. Ótimo neste formato.',
      },
    };
  }
  if (start === 'design' && fullUniverse && m === 6 && (o.count <= PAIR_PACKING_SIZE || o.count === 375)) {
    const base = shuffleInPlace(o.count === 375 ? design375() : pairPacking(), rng).slice(0, o.count);
    let perm = shuffleInPlace(universe.slice(), rng);
    let bets = relabel(base, perm);
    const ctx = o.avoidPopular === true ? {} : o.avoidPopular;
    const flagged = (b: number[]) => (ctx && popularity(b, ctx).score >= POPULAR_THRESHOLD ? 1 : 0);
    let flags = bets.map(flagged),
      remaining = flags.filter(Boolean).length,
      steps = 0,
      acceptedMoves = 0;
    // Toda troca é uma permutação GLOBAL. A cobertura e a distribuição são invariantes.
    const rows = universe.map((n) => base.flatMap((b, i) => (b.includes(n) ? [i] : [])));
    while (remaining && steps < 900) {
      steps++;
      const badRows = flags.flatMap((v, i) => (v ? [i] : []));
      const bad = badRows[Math.floor(rng() * badRows.length)];
      const a = base[bad][Math.floor(6 * rng())] - 1,
        b = Math.floor(60 * rng());
      if (a === b) continue;
      const ids = [...new Set([...rows[a], ...rows[b]])];
      [perm[a], perm[b]] = [perm[b], perm[a]];
      const changed = relabel(
          ids.map((i) => base[i]),
          perm,
        ),
        scores = changed.map(flagged);
      const delta = ids.reduce((v, i, j) => v + scores[j] - flags[i], 0);
      if (delta <= 0) {
        remaining += delta;
        acceptedMoves++;
        ids.forEach((i, j) => {
          bets[i] = changed[j];
          flags[i] = scores[j];
        });
      } else [perm[a], perm[b]] = [perm[b], perm[a]];
    }
    const energy = new State(bets, W).energy;
    return {
      bets,
      trace: {
        algorithm: 'cyclic',
        version: ENGINE_VERSION,
        seed: o.seed,
        steps,
        restarts: 0,
        start,
        initialEnergy: energy,
        finalEnergy: energy,
        energyZero: energy === 0,
        acceptedMoves,
        popularBets: ctx ? remaining : undefined,
        note:
          o.count === 375
            ? '375 jogos com pares equilibrados. Quina+ ótima e quadra+ medida por enumeração.'
            : 'Packing de 110. Ótimo de quadra+ e quina+.',
      },
    };
  }
  let initial: number[][];
  if (start === 'design' && fullUniverse && m === 6) {
    const perm = shuffleInPlace(
      Array.from({ length: 60 }, (_, i) => i + 1),
      rng,
    );
    const design = shuffleInPlace(relabel(pairPacking(), perm), rng).slice(
      0,
      Math.min(o.count, PAIR_PACKING_SIZE),
    );
    initial = distinctRandomBets(o.count, m, universe, rng, design);
  } else initial = distinctRandomBets(o.count, m, universe, rng);

  const restarts = Math.max(1, Math.min(8, o.restarts ?? 2));
  const steps = Math.max(0, Math.min(2_000_000, o.steps ?? Math.min(400_000, 2000 * o.count)));
  const positive = W.filter((w) => w > 0 && w !== Infinity);
  const unit = positive.length ? Math.min(...positive) : 1;
  const ctx: PopularityContext | null =
    m === 6 && o.avoidPopular ? (o.avoidPopular === true ? {} : o.avoidPopular) : null;
  const positiveW = W.filter((w) => w > 0 && w !== Infinity);
  const popUnit = (positiveW.length ? Math.min(...positiveW) : 1) * 50;
  const penalty = ctx
    ? (b: number[]) => {
        const sc = popularity(b, ctx).score;
        return sc >= POPULAR_THRESHOLD ? sc * popUnit : 0;
      }
    : () => 0;
  let best = initial.map((b) => b.slice());
  const s0 = new State(initial, W, penalty);
  const initialEnergy = s0.energy;
  let bestEnergy = s0.energy,
    accepted = 0;
  if (bestEnergy > 0 && (o.count > 1 || ctx)) {
    for (let r = 0; r < restarts; r++) {
      const st = new State(best, W, penalty);
      const T0 = 3 * unit,
        T1 = 0.02 * unit;
      for (let it = 0; it < steps; it++) {
        if (st.energy === 0) break;
        const T = T0 * Math.pow(T1 / T0, it / Math.max(1, steps - 1));
        const i = Math.floor(rng() * st.n);
        const bet = st.bets[i];
        const x = bet[Math.floor(rng() * m)];
        const y = universe[Math.floor(rng() * universe.length)];
        if (st.member[i][y]) continue;
        const d0 = st.delta(i, x, y);
        if (d0 === Infinity) continue;
        const d = ctx ? d0 + st.penaltyDelta(i, x, y) : d0;
        if (d <= 0 || rng() < Math.exp(-d / T)) {
          // Evitar duplicar exatamente outra aposta (m>6: já coberto por W=Infinity).
          st.apply(i, x, y, d);
          accepted++;
          if (st.energy < bestEnergy - 1e-9) {
            bestEnergy = st.energy;
            best = st.bets.map((b) => b.slice());
          }
        }
      }
    }
  }
  const popularBets = ctx
    ? best.filter((b) => popularity(b, ctx).score >= POPULAR_THRESHOLD).length
    : undefined;
  const pairEnergy = new State(best, W).energy;
  // Garantia final: nenhuma aposta duplicada.
  if (new Set(best.map((b) => b.join(','))).size !== best.length)
    throw Error('Falha interna: apostas duplicadas após otimização.');
  return {
    bets: best,
    trace: {
      algorithm: 'design+simulated-annealing',
      version: ENGINE_VERSION,
      seed: o.seed,
      steps,
      restarts,
      start,
      initialEnergy,
      finalEnergy: pairEnergy,
      acceptedMoves: accepted,
      energyZero: pairEnergy === 0,
      popularBets,
      note:
        pairEnergy === 0
          ? 'Energia zero: nenhum par de apostas pode premiar no mesmo sorteio na faixa-objetivo ⇒ limite de Boole atingido (ótimo provado).'
          : 'Há sobreposições nesta carteira; o resultado é heurístico (sem prova de ótimo global) e foi reavaliado exatamente.',
    },
  };
}
