/**
 * LottoMind AI 3.0 — Scientific Optimization Engine.
 *
 * 1. Gera carteiras candidatas por vários métodos (aleatório com várias
 *    sementes, métodos da versão 2.3, rodadas disjuntas, design algébrico +
 *    recozimento, recozimento a partir do acaso).
 * 2. Calcula probabilidades EXATAS de cada carteira (exact-evaluator).
 * 3. Elimina carteiras dominadas (Pareto em quadra+, quina+, Sena e custo).
 * 4. Seleciona pelo objetivo (lexicográfico) e explica a escolha, com certificados.
 * Nenhuma etapa usa resultados passados: não há previsão de dezenas.
 */
import {
  C,
  ENGINE_VERSION,
  SIMPLE_PRICE,
  mulberry32,
  randomSextet,
  shuffleInPlace,
  TOTAL_OUTCOMES,
} from './combinatorics';
import { evaluatePortfolio, type ExactPortfolioReport } from './exact-evaluator';
import { optimizePortfolioV3, type Objective, type OptimizerTrace } from './optimizer';
import { popularity, POPULAR_THRESHOLD } from './popularity';
import { megaBatch } from '../v2-generator';
import { optimizePortfolio as legacyOptimize } from '../global-coverage-optimizer';

export type EngineInput = {
  count?: number;
  budget?: number;
  pick?: number;
  objective: Objective;
  preference?: 'diversity' | 'concentration';
  universe?: number[];
  concentrationSize?: number;
  seed?: number;
  randomSeeds?: number;
  includeLegacy?: boolean;
  steps?: number;
  /** Filtro anti-divisão (não muda probabilidades; efeito financeiro desconhecido). */
  avoidPopular?: boolean;
  lastDraw?: number[];
};
export type Candidate = {
  id: string;
  label: string;
  family: 'random' | 'legacy-2.3' | 'v3';
  seed: number;
  bets: number[][];
  report: ExactPortfolioReport;
  trace?: OptimizerTrace;
  dominated: boolean;
  runtimeMs: number;
};
export type EngineResult = {
  engineVersion: string;
  input: Required<Pick<EngineInput, 'objective'>> & {
    count: number;
    pick: number;
    budget: number | null;
    seed: number;
    universeSize: number;
  };
  candidates: Candidate[];
  selected: Candidate;
  randomBaseline: {
    seeds: number;
    quadraMean: number;
    quadraSd: number;
    quadraMin: number;
    quadraMax: number;
    quinaMean: number;
    sena: number;
  };
  gain: { quadraAbsPoints: number; quadraRelative: number; quinaAbsPoints: number; quinaRelative: number };
  explanation: string[];
  warnings: string[];
  elapsedMs: number;
};

const key = (o: Objective): ('quadraPlus' | 'quinaPlus' | 'sena')[] =>
  o === 'quina'
    ? ['quinaPlus', 'quadraPlus', 'sena']
    : o === 'sena'
      ? ['sena', 'quadraPlus', 'quinaPlus']
      : ['quadraPlus', 'quinaPlus', 'sena'];

function distinctRandom(count: number, pick: number, universe: number[], rng: () => number): number[][] {
  const seen = new Set<string>(),
    out: number[][] = [];
  let trials = 0;
  while (out.length < count) {
    if (++trials > 1000 * count) throw Error('Não foi possível evitar sextetos repetidos neste universo.');
    const b =
      pick === 6
        ? randomSextet(universe, rng)
        : shuffleInPlace(universe.slice(), rng)
            .slice(0, pick)
            .sort((a, b) => a - b);
    const k = b.join(',');
    if (!seen.has(k) && (pick === 6 || out.every((t) => t.filter((x) => b.includes(x)).length < 6))) {
      seen.add(k);
      out.push(b);
    }
  }
  return out;
}
/** Rodadas de 10 apostas disjuntas (partições aleatórias das 60 dezenas). */
function disjointRounds(count: number, rng: () => number): number[][] {
  const out: number[][] = [],
    seen = new Set<string>();
  while (out.length < count) {
    const perm = shuffleInPlace(
      Array.from({ length: 60 }, (_, i) => i + 1),
      rng,
    );
    for (let r = 0; r < 10 && out.length < count; r++) {
      const b = perm.slice(r * 6, r * 6 + 6).sort((a, b) => a - b);
      const k = b.join(',');
      if (!seen.has(k)) {
        seen.add(k);
        out.push(b);
      }
    }
  }
  return out;
}

function dominates(a: ExactPortfolioReport, b: ExactPortfolioReport): boolean {
  const ge =
    a.favorable.quadraPlus >= b.favorable.quadraPlus &&
    a.favorable.quinaPlus >= b.favorable.quinaPlus &&
    a.favorable.sena >= b.favorable.sena &&
    a.cost <= b.cost;
  const gt =
    a.favorable.quadraPlus > b.favorable.quadraPlus ||
    a.favorable.quinaPlus > b.favorable.quinaPlus ||
    a.favorable.sena > b.favorable.sena ||
    a.cost < b.cost;
  return ge && gt;
}

export function runEngine(input: EngineInput): EngineResult {
  const t0 = Date.now();
  const pick = input.pick ?? 6;
  if (!Number.isInteger(pick) || pick < 6 || pick > 10) throw Error('Dezenas por aposta: 6 a 10.');
  const unit = SIMPLE_PRICE * C(pick, 6);
  let count = input.count ?? (input.budget !== undefined ? Math.floor((input.budget + 1e-9) / unit) : 0);
  if (input.count !== undefined && input.budget !== undefined)
    count = Math.min(input.count, Math.floor((input.budget + 1e-9) / unit));
  if (!Number.isInteger(count) || count < 1)
    throw Error(
      `Orçamento/quantidade insuficiente: uma aposta de ${pick} dezenas custa R$ ${unit.toFixed(2)}.`,
    );
  if (count * C(pick, 6) > 1000)
    throw Error(
      'Limite do motor online: 1.000 apostas simples equivalentes por execução (use o script offline para mais).',
    );
  const seed = Number.isInteger(input.seed) ? input.seed! : 20261129;
  const rng = mulberry32(seed);
  let universe = [...new Set(input.universe ?? Array.from({ length: 60 }, (_, i) => i + 1))].sort(
    (a, b) => a - b,
  );
  const warnings: string[] = [];
  if (input.preference === 'concentration' && !input.universe) {
    const size = Math.max(pick + 1, Math.min(59, input.concentrationSize ?? 30));
    universe = shuffleInPlace(universe.slice(), rng)
      .slice(0, size)
      .sort((a, b) => a - b);
    warnings.push(
      `Concentração: carteira limitada a ${size} dezenas sorteadas pela semente ${seed}. Concentrar reduz a chance de pelo menos um prêmio (mais sobreposição) e aumenta a chance de vários prêmios no mesmo sorteio; não altera a chance de Sena.`,
    );
  }
  if (C(universe.length, 6) < count * C(pick, 6) || (count > 1 && 2 * pick - universe.length >= 6))
    throw Error('Universo insuficiente para evitar sextetos repetidos.');
  if (pick > 6 && input.avoidPopular) {
    warnings.push('Filtro de padrões disponível apenas para jogos simples.');
    input = { ...input, avoidPopular: false };
  }
  if (C(universe.length, pick) < count)
    throw Error('O universo escolhido não comporta tantas apostas distintas.');
  const candidates: Candidate[] = [];
  const add = (
    id: string,
    label: string,
    family: Candidate['family'],
    s: number,
    make: () => { bets: number[][]; trace?: OptimizerTrace },
  ) => {
    const t = Date.now();
    const { bets, trace } = make();
    const report = evaluatePortfolio(bets.map((numbers) => ({ numbers })));
    candidates.push({
      id,
      label,
      family,
      seed: s,
      bets,
      report,
      trace,
      dominated: false,
      runtimeMs: Date.now() - t,
    });
  };
  const R = Math.max(1, Math.min(10, input.randomSeeds ?? (count > 200 ? 3 : 5))); // carteiras grandes: menos réplicas para caber no limite de 60 s da Vercel
  for (let r = 0; r < R; r++) {
    const s = (seed + 7919 * (r + 1)) | 0;
    add(`random-${r + 1}`, `Aleatório uniforme #${r + 1}`, 'random', s, () => ({
      bets: distinctRandom(count, pick, universe, mulberry32(s)),
    }));
  }
  const full = universe.length === 60;
  if (pick === 6 && full && (input.includeLegacy ?? count <= 200)) {
    add('legacy-diversity', 'v2.3 · Máxima diversidade (megaBatch)', 'legacy-2.3', seed, () => ({
      bets: megaBatch(count, 'quadra', 'diversity', seed).map((t) => t.numbers),
    }));
    add('legacy-annealing', 'v2.3 · Pesquisa combinatória (recozimento)', 'legacy-2.3', seed, () => {
      const base = megaBatch(count, 'quadra', 'diversity', seed);
      return {
        bets: legacyOptimize(base, input.objective === 'quina' ? 'quina' : 'quadra', seed).tickets.map(
          (t) => t.numbers,
        ),
      };
    });
  }
  if (pick === 6 && full)
    add('v3-disjoint', 'v3 · Rodadas disjuntas (partições de 60)', 'v3', seed, () => ({
      bets: disjointRounds(count, mulberry32(seed ^ 0x5bd1e995)),
    }));
  add(
    'v3-design',
    pick === 6 && full && (count <= 110 || count === 375)
      ? 'v3.3 · Desenho cíclico'
      : 'v3 · Design + recozimento',
    'v3',
    seed,
    () => {
      const r = optimizePortfolioV3({
        count,
        pick,
        objective: input.objective,
        seed,
        universe,
        steps: input.steps,
        avoidPopular: input.avoidPopular ? { lastDraw: input.lastDraw } : undefined,
      });
      return { bets: r.bets, trace: r.trace };
    },
  );
  if (!(full && pick === 6 && count === 375))
    add('v3-anneal-random', 'v3 · Recozimento a partir do acaso', 'v3', seed + 1, () => {
      const r = optimizePortfolioV3({
        count,
        pick,
        objective: input.objective,
        seed: seed + 1,
        universe,
        start: 'random',
        steps: input.steps,
        avoidPopular: input.avoidPopular ? { lastDraw: input.lastDraw } : undefined,
      });
      return { bets: r.bets, trace: r.trace };
    });
  for (const c of candidates) c.dominated = candidates.some((o) => o !== c && dominates(o.report, c.report));
  const order = key(input.objective);
  const popCount = (c: Candidate) =>
    input.avoidPopular
      ? c.bets.filter((b) => popularity(b, { lastDraw: input.lastDraw }).score >= POPULAR_THRESHOLD).length
      : 0;
  const pops = new Map(candidates.map((c) => [c, popCount(c)] as const));
  const ranked = [...candidates].sort((a, b) => {
    for (const k of order) {
      const d = b.report.favorable[k] - a.report.favorable[k];
      if (d) return d;
    }
    if (a.report.cost !== b.report.cost) return a.report.cost - b.report.cost;
    const diff = pops.get(a)! - pops.get(b)!;
    if (diff) return diff;
    const pref = { v3: 0, 'legacy-2.3': 1, random: 2 } as const; // empate exato: preferir método documentado/certificado
    return pref[a.family] - pref[b.family];
  });
  const selected = ranked[0];
  const tied = ranked.filter(
    (c) => c !== selected && order.every((k) => c.report.favorable[k] === selected.report.favorable[k]),
  );
  const rnd = candidates.filter((c) => c.family === 'random').map((c) => c.report);
  const qs = rnd.map((r) => r.probability.quadraPlus),
    qm = qs.reduce((a, b) => a + b, 0) / qs.length;
  const qsd = Math.sqrt(qs.reduce((a, b) => a + (b - qm) ** 2, 0) / Math.max(1, qs.length - 1));
  const qim = rnd.reduce((a, r) => a + r.probability.quinaPlus, 0) / rnd.length;
  const sp = selected.report.probability;
  const explanation: string[] = [];
  explanation.push(
    `Selecionada: “${selected.label}” — maior ${order[0] === 'quadraPlus' ? 'chance de pelo menos uma quadra+' : order[0] === 'quinaPlus' ? 'chance de pelo menos uma quina+' : 'chance de Sena'} entre ${candidates.length} carteiras avaliadas exatamente (desempate: ${order.slice(1).join(', ')}).`,
  );
  if (tied.length)
    explanation.push(
      `Empate exato com ${tied.length} outra(s) carteira(s) (${tied.map((t) => t.label).join('; ')}): todas têm as mesmas probabilidades em todas as faixas — não existe melhoria adicional possível entre elas.`,
    );
  explanation.push(...selected.report.certificates.reason);
  if (!selected.report.certificates.quadraPlusOptimal && pick === 6)
    explanation.push(
      `Quadra+: ${(sp.quadraPlus * 100).toFixed(4)}% contra limite superior de Boole ${(selected.report.bounds.booleQuadraPlus * 100).toFixed(4)}%; limite refinado ${(selected.report.bounds.upperQuadraPlus * 100).toFixed(5)}%. Ótimo global não certificado.`,
    );
  if (input.objective === 'sena')
    explanation.push(
      'Objetivo Sena: todas as carteiras com o mesmo número de combinações distintas empatam exatamente; o desempate usa quadra+ e quina+.',
    );
  if (pick > 6)
    explanation.push(
      `Apostas de ${pick} dezenas: cada uma equivale a ${C(pick, 6)} apostas simples sobrepostas; a chance de algum prêmio cai frente ao mesmo valor em apostas simples, enquanto a chance de prêmios múltiplos aumenta.`,
    );
  if (input.avoidPopular) {
    const left = selected.bets.filter(
      (b) => popularity(b, { lastDraw: input.lastDraw }).score >= POPULAR_THRESHOLD,
    ).length;
    explanation.push(
      `Anti-divisão: ${left === 0 ? 'nenhuma' : left} aposta(s) com perfil popular (datas, sequências, progressões, desenhos no volante, múltiplos de 5${input.lastDraw ? ', último sorteio' : ''}). Isso não muda a chance de acertar; efeito financeiro desconhecido com muitos ganhadores.`,
    );
  }
  explanation.push(
    'Nenhuma dezena é tratada como mais provável. A melhoria é de COBERTURA (organização dos bilhetes), não de previsão.',
  );
  return {
    engineVersion: ENGINE_VERSION,
    input: {
      objective: input.objective,
      count,
      pick,
      budget: input.budget ?? null,
      seed,
      universeSize: universe.length,
    },
    candidates,
    selected,
    randomBaseline: {
      seeds: R,
      quadraMean: qm,
      quadraSd: qsd,
      quadraMin: Math.min(...qs),
      quadraMax: Math.max(...qs),
      quinaMean: qim,
      sena: rnd[0].probability.sena,
    },
    gain: {
      quadraAbsPoints: (sp.quadraPlus - qm) * 100,
      quadraRelative: qm ? sp.quadraPlus / qm - 1 : 0,
      quinaAbsPoints: (sp.quinaPlus - qim) * 100,
      quinaRelative: qim ? sp.quinaPlus / qim - 1 : 0,
    },
    explanation,
    warnings,
    elapsedMs: Date.now() - t0,
  };
}

export const ONE_IN = (p: number) => (p > 0 ? Math.round(1 / p) : Infinity);
export { TOTAL_OUTCOMES };
