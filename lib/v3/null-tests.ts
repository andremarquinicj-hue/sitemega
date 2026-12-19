import { mulberry32, C, TOTAL_OUTCOMES } from './combinatorics';
import { wilson, lnGamma } from './stats-math';

/** Cauda bicaudal por distância à média binomial. */
export function binomialTail(n: number, p: number, distance: number) {
  let sum = 0;
  for (let k = 0; k <= n; k++)
    if (Math.abs(k - n * p) + 1e-10 >= distance)
      sum += Math.exp(
        lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log1p(-p),
      );
  return Math.min(1, sum);
}

/** Mesmo com escolhas adaptativas baseadas no passado, sob H0 a distribuição
 * condicional dos acertos top-6 é sempre a mesma hipergeométrica. */
export function hitTails(n: number) {
  const p = Array.from({ length: 7 }, (_, j) => (C(6, j) * C(54, 6 - j)) / TOTAL_OUTCOMES);
  const dp = new Float64Array(6 * n + 1);
  dp[0] = 1;
  for (let i = 1; i <= n; i++) {
    for (let j = 6 * i; j >= 0; j--) {
      let v = 0;
      for (let h = 0; h <= 6 && h <= j; h++) v += dp[j - h] * p[h];
      dp[j] = v;
    }
  }
  for (let j = 6 * n - 1; j >= 0; j--) dp[j] = Math.min(1, dp[j] + dp[j + 1]);
  return dp;
}

/** Gera concursos iid completos, preservando dependência intraconcurso,
 * censura das lacunas e tamanho da série. Estatísticas de Pearson usadas
 * apenas para ordenar as réplicas, sem supor qui-quadrado. */
export function calibrate(n: number, pair: number, gap: number, reps = 999) {
  const rng = mulberry32(976361 + n);
  let p = 0,
    g = 0;
  const deck = Array.from({ length: 60 }, (_, i) => i);
  const pairs = new Int32Array(3600),
    last = new Int32Array(60),
    bins = new Int32Array(31);
  const probs = Array.from(bins, (_, k) => 0.9 ** k * (k === 30 ? 1 : 0.1));
  for (let r = 0; r < reps; r++) {
    pairs.fill(0);
    last.fill(-1);
    bins.fill(0);
    let count = 0,
      pairSq = 0;
    for (let t = 0; t < n; t++) {
      for (let i = 0; i < 6; i++) {
        const j = i + Math.floor(rng() * (60 - i)),
          x = deck[j];
        deck[j] = deck[i];
        deck[i] = x;
        if (last[x] >= 0) {
          bins[Math.min(30, t - last[x] - 1)]++;
          count++;
        }
        last[x] = t;
        for (let h = 0; h < i; h++) {
          const y = deck[h];
          pairSq += 1 + 2 * pairs[x < y ? 60 * x + y : 60 * y + x]++;
        }
      }
    }
    let obs = 0,
      exp = 0,
      stat = 0,
      prevO = 0,
      prevE = 0;
    for (let k = 0; k < 31; k++) {
      obs += bins[k];
      exp += probs[k] * count;
      if (exp >= 5) {
        if (prevE) stat += (prevO - prevE) ** 2 / prevE;
        prevO = obs;
        prevE = exp;
        obs = exp = 0;
      }
    }
    stat += (obs + prevO - exp - prevE) ** 2 / (exp + prevE);
    if ((pairSq * 118) / n - 15 * n + 1e-7 >= pair) p++;
    if (stat + 1e-8 >= gap) g++;
  }
  const report = (k: number) => ({ pValue: (k + 1) / (reps + 1), mc95: wilson(k, reps), replicates: reps });
  return { pairs: report(p), gaps: report(g) };
}
