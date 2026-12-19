/**
 * Auditoria do histórico e testes de aleatoriedade — LottoMind AI 3.0.
 *
 * Cada teste compara o histórico com a distribuição de referência (exata, assintótica ou simulada) sob a
 * hipótese nula H0: "cada concurso é um sorteio uniforme e independente de 6
 * dezenas distintas entre 60". Os p-valores de toda a família são corrigidos
 * por Holm–Bonferroni. Rejeitar H0 seria apenas um indício a investigar
 * (inclusive erro de dados), nunca uma previsão.
 */
import { binomialTail, calibrate } from './null-tests';
import { C } from './combinatorics';
import { chiSquarePValue, holm } from './stats-math';

export type HistoryDraw = { contest: number; date: string; numbers: number[] };
export type DataAudit = {
  received: number;
  valid: number;
  invalid: number;
  duplicatesRemoved: number;
  conflictingDuplicates: number[];
  firstContest: number | null;
  lastContest: number | null;
  lastDate: string | null;
  expectedFromContest1: number;
  missingCount: number;
  missingSample: number[];
  completeFromContest1: boolean;
  dateOrderViolations: number[];
};

export function auditHistory(raw: HistoryDraw[]): { audit: DataAudit; draws: HistoryDraw[] } {
  const byContest = new Map<number, HistoryDraw>();
  const conflicts = new Set<number>();
  let invalid = 0,
    dup = 0;
  for (const d of raw) {
    const nums = Array.isArray(d?.numbers) ? [...d.numbers].sort((a, b) => a - b) : [];
    if (
      !Number.isSafeInteger(d?.contest) ||
      d.contest < 1 ||
      nums.length !== 6 ||
      new Set(nums).size !== 6 ||
      nums.some((n) => !Number.isInteger(n) || n < 1 || n > 60) ||
      typeof d.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(d.date) ||
      !Number.isFinite(Date.parse(d.date)) ||
      new Date(d.date.slice(0, 10)).toISOString().slice(0, 10) !== d.date.slice(0, 10)
    ) {
      invalid++;
      continue;
    }
    const prev = byContest.get(d.contest);
    if (prev) {
      dup++;
      if (prev.numbers.join(',') !== nums.join(',') || prev.date.slice(0, 10) !== d.date.slice(0, 10))
        conflicts.add(d.contest);
      continue;
    }
    byContest.set(d.contest, { contest: d.contest, date: d.date.slice(0, 10), numbers: nums });
  }
  const draws = [...byContest.values()].sort((a, b) => a.contest - b.contest);
  const last = draws.at(-1)?.contest ?? null;
  const missing: number[] = [];
  let expected = 1;
  for (const draw of draws) {
    while (expected < draw.contest && missing.length < 50) missing.push(expected++);
    expected = draw.contest + 1;
  }
  const violations: number[] = [];
  for (let i = 1; i < draws.length; i++)
    if (draws[i].date < draws[i - 1].date) violations.push(draws[i].contest);
  return {
    draws,
    audit: {
      received: raw.length,
      valid: draws.length,
      invalid,
      duplicatesRemoved: dup,
      conflictingDuplicates: [...conflicts].sort((a, b) => a - b),
      firstContest: draws[0]?.contest ?? null,
      lastContest: last,
      lastDate: draws.at(-1)?.date ?? null,
      expectedFromContest1: last ?? 0,
      missingCount: (last ?? 0) - draws.length,
      missingSample: missing.slice(0, 50),
      completeFromContest1:
        missing.length === 0 && draws.length > 0 && !invalid && !conflicts.size && !violations.length,
      dateOrderViolations: violations.slice(0, 50),
    },
  };
}

export type TestResult = {
  id: string;
  name: string;
  statistic: number;
  df: number | null;
  pValue: number;
  pHolm?: number;
  mc95?: [number, number];
  replicates?: number;
  observed: string;
  expected: string;
  verdict: string;
};

function chiGof(observed: number[], expectedProb: number[], n: number): { stat: number; df: number } {
  // agrupa células com esperado < 5 nas extremidades
  const obs: number[] = [],
    exp: number[] = [];
  let accO = 0,
    accE = 0;
  for (let i = 0; i < observed.length; i++) {
    accO += observed[i];
    accE += expectedProb[i] * n;
    if (accE >= 5) {
      obs.push(accO);
      exp.push(accE);
      accO = 0;
      accE = 0;
    }
  }
  if (accE > 0) {
    if (exp.length) {
      obs[obs.length - 1] += accO;
      exp[exp.length - 1] += accE;
    } else {
      obs.push(accO);
      exp.push(accE);
    }
  }
  const stat = obs.reduce((s, o, i) => s + (o - exp[i]) ** 2 / exp[i], 0);
  return { stat, df: Math.max(1, obs.length - 1) };
}
const hyper = (N: number, K: number, n: number, k: number) => (C(K, k) * C(N - K, n - k)) / C(N, n);

/** Distribuição exata da soma de 6 dezenas distintas de 1..60 (DP). */
export function exactSumDistribution(): number[] {
  // dp[k][s] = nº de subconjuntos de tamanho k com soma s
  const max = 345;
  let dp = Array.from({ length: 7 }, () => new Float64Array(max + 1));
  dp[0][0] = 1;
  for (let x = 1; x <= 60; x++) {
    const next = dp.map((r) => r.slice());
    for (let k = 0; k < 6; k++)
      for (let s = 0; s + x <= max; s++) if (dp[k][s]) next[k + 1][s + x] += dp[k][s];
    dp = next;
  }
  const total = C(60, 6);
  return Array.from(dp[6], (v) => v / total);
}

export function randomnessTests(draws: HistoryDraw[]): { n: number; tests: TestResult[]; summary: string } {
  const n = draws.length;
  if (n < 50)
    return {
      n,
      tests: [],
      summary: 'Histórico insuficiente (mínimo 50 concursos) para testes de aleatoriedade.',
    };
  if (draws.some((d, i) => i && d.contest !== draws[i - 1].contest + 1))
    return { n, tests: [], summary: 'Série com lacunas. Complete o histórico antes de testar.' };
  const tests: TestResult[] = [];
  const freq = new Array(61).fill(0);
  for (const d of draws) for (const x of d.numbers) freq[x]++;
  const E = (n * 6) / 60,
    p = 0.1;
  // 1. Uniformidade das frequências, com correção para amostragem sem reposição dentro do concurso.
  {
    const raw = freq.slice(1).reduce((s, o) => s + (o - E) ** 2, 0) / (E * (1 - p));
    const stat = (raw * 59) / 60;
    const maxF = Math.max(...freq.slice(1)),
      minF = Math.min(...freq.slice(1));
    tests.push({
      id: 'freq-uniform',
      name: 'Uniformidade das 60 dezenas (χ² ajustado)',
      statistic: stat,
      df: 59,
      pValue: chiSquarePValue(stat, 59),
      observed: `mín ${minF}, máx ${maxF}`,
      expected: `${E.toFixed(1)} por dezena`,
      verdict: '',
    });
  }
  // 2. Maior desvio individual (60 z-scores; mínimo p com Bonferroni interno).
  {
    const sd = Math.sqrt(n * p * (1 - p));
    const zs = freq.slice(1).map((o) => (o - E) / sd);
    const zmax = Math.max(...zs.map(Math.abs));
    const pmin = Math.min(1, 60 * binomialTail(n, p, zmax * sd));
    const which = zs.findIndex((z) => Math.abs(z) === zmax) + 1;
    tests.push({
      id: 'max-number-z',
      name: 'Dezena mais desviante (z máximo, Bonferroni ×60)',
      statistic: zmax,
      df: null,
      pValue: pmin,
      observed: `dezena ${which}: ${freq[which]} vezes`,
      expected: `${E.toFixed(1)} ± ${sd.toFixed(1)}`,
      verdict: '',
    });
  }
  // 3. Pares/ímpares por concurso (hipergeométrica 30/60).
  {
    const obs = Array(7).fill(0);
    for (const d of draws) obs[d.numbers.filter((x) => x % 2 === 0).length]++;
    const g = chiGof(
      obs,
      obs.map((_, k) => hyper(60, 30, 6, k)),
      n,
    );
    tests.push({
      id: 'parity',
      name: 'Quantidade de pares por concurso',
      statistic: g.stat,
      df: g.df,
      pValue: chiSquarePValue(g.stat, g.df),
      observed: obs.join('/'),
      expected: obs.map((_, k) => (hyper(60, 30, 6, k) * n).toFixed(0)).join('/'),
      verdict: '',
    });
  }
  // 4. Soma das dezenas (distribuição exata, 10 faixas de quantis).
  {
    const dist = exactSumDistribution();
    const cdf: number[] = [];
    let acc = 0;
    for (const v of dist) {
      acc += v;
      cdf.push(acc);
    }
    const cuts = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((q) => cdf.findIndex((c) => c >= q));
    const binOf = (s: number) => {
      let b = 0;
      while (b < cuts.length && s > cuts[b]) b++;
      return b;
    };
    const probs = Array(10).fill(0);
    dist.forEach((v, s) => {
      probs[binOf(s)] += v;
    });
    const obs = Array(10).fill(0);
    let sumAll = 0;
    for (const d of draws) {
      const s = d.numbers.reduce((a, b) => a + b, 0);
      sumAll += s;
      obs[binOf(s)]++;
    }
    const g = chiGof(obs, probs, n);
    tests.push({
      id: 'sum',
      name: 'Soma das seis dezenas (10 faixas exatas)',
      statistic: g.stat,
      df: g.df,
      pValue: chiSquarePValue(g.stat, g.df),
      observed: `média ${(sumAll / n).toFixed(2)}`,
      expected: 'média 183,00',
      verdict: '',
    });
  }
  // 5. Dezenas consecutivas: P(nenhum par consecutivo) = C(55,6)/C(60,6).
  {
    const p0 = C(55, 6) / C(60, 6);
    const none = draws.filter((d) => d.numbers.every((x, i) => i === 0 || x - d.numbers[i - 1] > 1)).length;
    const z = (none - n * p0) / Math.sqrt(n * p0 * (1 - p0));
    tests.push({
      id: 'consecutive',
      name: 'Concursos sem dezenas consecutivas',
      statistic: z,
      df: null,
      pValue: binomialTail(n, p0, Math.abs(none - n * p0)),
      observed: `${none} (${((100 * none) / n).toFixed(1)}%)`,
      expected: `${(n * p0).toFixed(0)} (${(100 * p0).toFixed(1)}%)`,
      verdict: '',
    });
  }
  // 6. Repetição entre concursos consecutivos (hipergeométrica 6/60).
  {
    const obs = Array(7).fill(0);
    for (let i = 1; i < n; i++) {
      const prev = new Set(draws[i - 1].numbers);
      obs[draws[i].numbers.filter((x) => prev.has(x)).length]++;
    }
    const g = chiGof(
      obs,
      obs.map((_, k) => hyper(60, 6, 6, k)),
      n - 1,
    );
    tests.push({
      id: 'repeat',
      name: 'Dezenas repetidas do concurso anterior',
      statistic: g.stat,
      df: g.df,
      pValue: chiSquarePValue(g.stat, g.df),
      observed: obs.slice(0, 4).join('/'),
      expected: [0, 1, 2, 3].map((k) => (hyper(60, 6, 6, k) * (n - 1)).toFixed(0)).join('/'),
      verdict: '',
    });
  }
  // 7. Intervalos entre aparições (geométrica p=0,1), agrupados.
  {
    const gaps: number[] = [];
    const last = new Array(61).fill(-1);
    draws.forEach((d, t) => {
      for (const x of d.numbers) {
        if (last[x] >= 0) gaps.push(t - last[x]);
        last[x] = t;
      }
    });
    const B = 30;
    const obs = Array(B + 1).fill(0);
    for (const g of gaps) obs[Math.min(B, g - 1)]++;
    const probs = obs.map((_, k) => (k < B ? Math.pow(0.9, k) * 0.1 : Math.pow(0.9, B)));
    const g = chiGof(obs, probs, gaps.length);
    tests.push({
      id: 'gaps',
      name: 'Intervalos entre aparições (Monte Carlo)',
      statistic: g.stat,
      df: null,
      pValue: 1,
      observed: `${gaps.length} intervalos, média ${(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(2)}`,
      expected: 'média 10,00 (aprox., truncado)',
      verdict: '',
    });
  }
  // 8. Estabilidade temporal: homogeneidade das frequências em 4 eras.
  {
    const eras = 4,
      size = Math.floor(n / eras);
    let stat = 0;
    for (let e = 0; e < eras; e++) {
      const part = draws.slice(e * size, e === eras - 1 ? n : (e + 1) * size);
      const f = new Array(61).fill(0);
      for (const d of part) for (const x of d.numbers) f[x]++;
      const ne = part.length;
      for (let x = 1; x <= 60; x++) {
        const ex = (ne * 6 * freq[x]) / (n * 6);
        if (ex > 0) stat += (f[x] - ex) ** 2 / ex;
      }
    }
    stat *= 59 / 60 / (1 - p);
    const df = 59 * (eras - 1);
    tests.push({
      id: 'drift',
      name: 'Mudança estatística ao longo do tempo (4 eras)',
      statistic: stat,
      df,
      pValue: chiSquarePValue(stat, df),
      observed: `${eras} eras de ~${size} concursos`,
      expected: `χ² ≈ ${df}`,
      verdict: '',
    });
  }
  // 9. Dispersão dos 1.770 pares (calibração sob H0 por Monte Carlo).
  {
    const pc = new Float64Array(61 * 61);
    for (const d of draws)
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) pc[d.numbers[i] * 61 + d.numbers[j]]++;
    const ep = (n * 30) / 3540;
    let stat = 0,
      maxPair = 0;
    for (let a = 1; a <= 60; a++)
      for (let b = a + 1; b <= 60; b++) {
        const o = pc[a * 61 + b];
        stat += (o - ep) ** 2 / ep;
        maxPair = Math.max(maxPair, o);
      }
    const gap = tests.find((t) => t.id === 'gaps')!;
    const nulls = calibrate(n, stat, gap.statistic);
    Object.assign(gap, nulls.gaps);
    tests.push({
      id: 'pairs',
      name: 'Coocorrência de pares (Monte Carlo)',
      statistic: stat,
      df: null,
      ...nulls.pairs,
      observed: `máx ${maxPair} vezes`,
      expected: `${ep.toFixed(1)} por par`,
      verdict: '',
    });
  }
  const adj = holm(tests.map((t) => t.pValue));
  tests.forEach((t, i) => {
    t.pHolm = adj[i];
    t.verdict =
      adj[i] < 0.05
        ? 'Desvio significativo após Holm — investigar dados e repetir em dados novos.'
        : 'Compatível com sorteio uniforme e independente.';
  });
  const rejected = tests.filter((t) => (t.pHolm ?? 1) < 0.05).length;
  return {
    n,
    tests,
    summary:
      rejected === 0
        ? `Nenhum dos ${tests.length} testes rejeita a hipótese de sorteio uniforme e independente (α=5%, Holm). Não há evidência estatística de comportamento não uniforme a explorar.`
        : `${rejected} teste(s) rejeitaram H0 após correção. Antes de qualquer conclusão, verificar erros de dados e confirmar em concursos posteriores (prospectivamente).`,
  };
}
