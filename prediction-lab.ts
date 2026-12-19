/**
 * Laboratório de previsão — LottoMind AI 3.0.
 *
 * Protocolo (sem vazamento de dados futuros):
 *  - Para prever o concurso t, cada modelo vê SOMENTE os concursos < t.
 *  - Período de aquecimento (treino) → validação (escolha do melhor modelo) →
 *    teste (avaliação apenas do modelo escolhido, uma única hipótese).
 *  - Métricas: (a) acertos do jogo top-6 vs. esperança exata 0,6 e variância
 *    hipergeométrica exata; (b) escore de Brier das probabilidades de inclusão
 *    de cada dezena vs. o modelo uniforme (0,1), teste pareado.
 *  - Correção de Holm sobre todos os modelos na validação.
 */
import { normalCdf, holm, mean, variance } from './stats-math';
import { mulberry32 } from './combinatorics';
import { hitTails } from './null-tests';
import type { HistoryDraw } from './randomness';

export type ModelId =
  | 'uniform'
  | 'hot-all'
  | 'hot-30'
  | 'hot-100'
  | 'cold-all'
  | 'overdue'
  | 'ewma'
  | 'repeat-last'
  | 'dirichlet';
const MODELS: { id: ModelId; label: string }[] = [
  { id: 'uniform', label: 'Aleatório uniforme (referência)' },
  { id: 'hot-all', label: 'Quentes — histórico completo' },
  { id: 'hot-30', label: 'Quentes — últimos 30' },
  { id: 'hot-100', label: 'Quentes — últimos 100' },
  { id: 'cold-all', label: 'Frias — histórico completo' },
  { id: 'overdue', label: 'Mais atrasadas' },
  { id: 'ewma', label: 'Média móvel exponencial (λ=0,97)' },
  { id: 'repeat-last', label: 'Repetir dezenas do último concurso' },
  { id: 'dirichlet', label: 'Bayesiano Dirichlet-multinomial (α=50)' },
];

/** Probabilidades de inclusão (soma 6) a partir de escores não negativos. */
function toInclusion(scores: number[]): number[] {
  const q = scores.map(() => 0);
  let left = 6,
    ids = scores.map((_, i) => i);
  while (ids.length && left > 0) {
    const total = ids.reduce((s, i) => s + scores[i], 0);
    const full = ids.filter((i) => total && scores[i] * left >= total);
    if (!full.length) {
      for (const i of ids) q[i] = total ? (scores[i] * left) / total : left / ids.length;
      break;
    }
    for (const i of full) q[i] = 1;
    left -= full.length;
    ids = ids.filter((i) => !full.includes(i));
  }
  return q;
}
function top6(scores: number[], rng: () => number): number[] {
  return scores
    .map((s, i) => ({ n: i + 1, s: s + rng() * 1e-9 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map((o) => o.n);
}

export type ModelEval = {
  id: ModelId;
  label: string;
  evaluated: number;
  meanHits: number;
  z: number;
  p: number;
  pHolm?: number;
  brierGain: number;
  brierZ: number;
  brierP: number;
};
export type LabReport = {
  draws: number;
  warmup: number;
  validation: [number, number];
  test: [number, number];
  expectedHits: number;
  validationResults: ModelEval[];
  selected: ModelId;
  testResult: ModelEval;
  verdict: string;
  protocol: string[];
};

const EXP_HITS = 0.6,
  VAR_HITS = (6 * 0.1 * 0.9 * 54) / 59;

export function runPredictionLab(
  draws: HistoryDraw[],
  options: { warmup?: number; seed?: number } = {},
): LabReport {
  const n = draws.length;
  const warmup = options.warmup ?? Math.min(300, Math.floor(n * 0.2));
  if (!Number.isInteger(warmup) || warmup < 1) throw Error('Aquecimento inválido.');
  if (
    draws.some(
      (d, i) =>
        d.numbers.length !== 6 ||
        new Set(d.numbers).size !== 6 ||
        d.numbers.some((x) => !Number.isInteger(x) || x < 1 || x > 60) ||
        (i > 0 && (d.contest !== draws[i - 1].contest + 1 || d.date < draws[i - 1].date)),
    )
  )
    throw Error('Histórico inválido, fora de ordem ou com lacunas.');
  if (n - warmup < 100)
    throw Error('Histórico insuficiente para validação e teste (mínimo: aquecimento + 100 concursos).');
  const vEnd = warmup + Math.floor((n - warmup) / 2);
  const rng = mulberry32(options.seed ?? 20261129);
  // Estado incremental (só passado).
  const freq = new Float64Array(61),
    ew = new Float64Array(61).fill(0.1),
    lastSeen = new Int32Array(61).fill(-1);
  const hits: Record<ModelId, number[]> = {} as never,
    brier: Record<ModelId, number[]> = {} as never;
  for (const m of MODELS) {
    hits[m.id] = [];
    brier[m.id] = [];
  }
  for (let t = 0; t < n; t++) {
    if (t >= warmup) {
      const actual = new Uint8Array(61);
      for (const x of draws[t].numbers) actual[x] = 1;
      const window = (w: number) => {
        const f = new Float64Array(61);
        for (let k = Math.max(0, t - w); k < t; k++) for (const x of draws[k].numbers) f[x]++;
        return f;
      };
      const w30 = window(30),
        w100 = window(100);
      for (const m of MODELS) {
        let score: number[];
        switch (m.id) {
          case 'uniform':
            score = Array(60).fill(1);
            break;
          case 'hot-all':
            score = Array.from({ length: 60 }, (_, i) => freq[i + 1] + 1);
            break;
          case 'hot-30':
            score = Array.from({ length: 60 }, (_, i) => w30[i + 1] + 0.5);
            break;
          case 'hot-100':
            score = Array.from({ length: 60 }, (_, i) => w100[i + 1] + 0.5);
            break;
          case 'cold-all': {
            const mx = Math.max(...freq);
            score = Array.from({ length: 60 }, (_, i) => mx - freq[i + 1] + 1);
            break;
          }
          case 'overdue':
            score = Array.from({ length: 60 }, (_, i) => t - lastSeen[i + 1] + 1);
            break;
          case 'ewma':
            score = Array.from({ length: 60 }, (_, i) => ew[i + 1]);
            break;
          case 'repeat-last':
            score = Array.from({ length: 60 }, (_, i) => (draws[t - 1].numbers.includes(i + 1) ? 10 : 1));
            break;
          case 'dirichlet':
            score = Array.from({ length: 60 }, (_, i) => freq[i + 1] + 50);
            break;
        }
        const ticket =
          m.id === 'uniform'
            ? (() => {
                const a = Array.from({ length: 60 }, (_, i) => i + 1);
                for (let i = 0; i < 6; i++) {
                  const j = i + Math.floor(rng() * (60 - i));
                  [a[i], a[j]] = [a[j], a[i]];
                }
                return a.slice(0, 6);
              })()
            : top6(score, rng);
        hits[m.id].push(ticket.filter((x) => actual[x]).length);
        const q = toInclusion(score);
        let b = 0,
          b0 = 0;
        for (let x = 1; x <= 60; x++) {
          b += (q[x - 1] - actual[x]) ** 2;
          b0 += (0.1 - actual[x]) ** 2;
        }
        brier[m.id].push(b0 - b); // ganho positivo = melhor que uniforme
      }
    }
    for (const x of draws[t].numbers) {
      freq[x]++;
      lastSeen[x] = t;
    }
    for (let x = 1; x <= 60; x++) ew[x] = 0.97 * ew[x] + 0.03 * (draws[t].numbers.includes(x) ? 1 : 0);
  }
  const tails = new Map<number, Float64Array>();
  const evalRange = (id: ModelId, a: number, b: number): ModelEval => {
    const h = hits[id].slice(a - warmup, b - warmup),
      g = brier[id].slice(a - warmup, b - warmup);
    const mh = mean(h),
      z = (mh - EXP_HITS) / Math.sqrt(VAR_HITS / h.length);
    const mg = mean(g),
      sg = Math.sqrt(variance(g) / g.length),
      bz = sg < 1e-12 || Math.abs(mg) < 1e-12 ? 0 : mg / sg;
    if (!tails.has(h.length)) tails.set(h.length, hitTails(h.length));
    return {
      id,
      label: MODELS.find((m) => m.id === id)!.label,
      evaluated: h.length,
      meanHits: mh,
      z,
      p: tails.get(h.length)![h.reduce((s, x) => s + x, 0)],
      brierGain: mg,
      brierZ: bz,
      brierP: 1 - normalCdf(bz),
    };
  };
  const validationResults = MODELS.map((m) => evalRange(m.id, warmup, vEnd));
  const adj = holm(validationResults.map((r) => r.p));
  validationResults.forEach((r, i) => {
    r.pHolm = adj[i];
  });
  const candidates = validationResults.filter((r) => r.id !== 'uniform');
  const selected = candidates.sort((a, b) => b.meanHits - a.meanHits)[0].id;
  const testResult = evalRange(selected, vEnd, n);
  const anyValid = validationResults.some((r) => r.id === selected && (r.pHolm ?? 1) < 0.05);
  const testSig = testResult.p < 0.05 && testResult.meanHits > EXP_HITS;
  return {
    draws: n,
    warmup,
    validation: [draws[warmup].contest, draws[vEnd - 1].contest],
    test: [draws[vEnd].contest, draws[n - 1].contest],
    expectedHits: EXP_HITS,
    validationResults,
    selected,
    testResult,
    verdict:
      !anyValid && !testSig
        ? 'Nenhum modelo apresentou vantagem preditiva estatisticamente robusta: o modelo selecionado não passou em Holm na validação, e o melhor da validação não se confirmou no teste fora da amostra.'
        : testSig && anyValid
          ? 'Um modelo superou o acaso na validação E no teste. Isso exige confirmação prospectiva antes de qualquer uso.'
          : 'Resultado inconsistente entre validação e teste: típico de ajuste a ruído (overfitting).',
    protocol: [
      `Aquecimento: concursos ${draws[0].contest}–${draws[warmup - 1].contest} (nunca avaliados).`,
      `Validação: ${draws[warmup].contest}–${draws[vEnd - 1].contest} — acertos top-6, cauda hipergeométrica por convolução. Brier descritivo. Holm sobre ${MODELS.length} hipóteses.`,
      `Teste: ${draws[vEnd].contest}–${draws[n - 1].contest} — apenas o modelo escolhido na validação (uma hipótese).`,
      'Cada previsão usa apenas concursos anteriores; estado atualizado depois da avaliação de cada concurso.',
    ],
  };
}
