/**
 * LottoMind AI 3.0 — experimentos reproduzíveis (Seção 11 da especificação).
 *
 *   npx tsx scripts/v3-experiments.ts [historico.json]
 *
 * Gera docs/RESULTADOS_3_0.json e imprime tabelas Markdown. Todas as
 * probabilidades são EXATAS (enumeração sobre os 50.063.860 resultados); a
 * "incerteza" reportada é apenas a variação entre sementes dos algoritmos.
 * O arquivo de histórico (opcional) deve ser [{contest,date,numbers}].
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluatePortfolio } from '../lib/v3/exact-evaluator';
import { optimizePortfolioV3 } from '../lib/v3/optimizer';
import { mulberry32, randomSextet, ENGINE_VERSION } from '../lib/v3/combinatorics';
import { megaBatch } from '../lib/v2-generator';
import { optimizePortfolio as legacyOptimize } from '../lib/global-coverage-optimizer';
import { auditHistory, randomnessTests } from '../lib/v3/randomness';
import { runPredictionLab } from '../lib/v3/prediction-lab';

const U = Array.from({ length: 60 }, (_, i) => i + 1);
const ev = (b: number[][]) => evaluatePortfolio(b.map(numbers => ({ numbers })));
const rand = (n: number, s: number) => { const r = mulberry32(s), seen = new Set<string>(), o: number[][] = [];
  while (o.length < n) { const x = randomSextet(U, r); const k = x.join(); if (!seen.has(k)) { seen.add(k); o.push(x); } } return o; };
const stat = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1)); return { m, sd, min: Math.min(...xs), max: Math.max(...xs) }; };
const pct = (p: number, d = 4) => (p * 100).toFixed(d).replace('.', ',') + '%';

type Row = { method: string; n: number; q: number; qSd: number; qi: number; qiSd: number; sena: number; ms: number; certQ: string; certQi: string; gainPts: number; gainRel: number };
const rows: Row[] = [];
const sizes = [1, 5, 8, 10, 20, 50, 100, 200];
const SEEDS_RANDOM = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const SEEDS_ALG = [101, 102, 103];
for (const n of sizes) {
  const run = (method: string, seeds: number[], make: (s: number) => number[][]) => {
    const qs: number[] = [], qis: number[] = [], ts: number[] = []; let cq = 0, cqi = 0, sena = 0;
    for (const s of seeds) { const t = Date.now(); const bets = make(s); const gen = Date.now() - t; const r = ev(bets);
      qs.push(r.probability.quadraPlus); qis.push(r.probability.quinaPlus); ts.push(gen + r.elapsedMs); sena = r.probability.sena;
      if (r.certificates.quadraPlusOptimal) cq++; if (r.certificates.quinaPlusOptimal) cqi++; }
    const a = stat(qs), b = stat(qis);
    return { method, n, q: a.m, qSd: a.sd, qi: b.m, qiSd: b.sd, sena, ms: Math.round(stat(ts).m), certQ: `${cq}/${seeds.length}`, certQi: `${cqi}/${seeds.length}`, gainPts: 0, gainRel: 0 };
  };
  const base = run('Aleatório uniforme', SEEDS_RANDOM, s => rand(n, s));
  const list = [base,
    run('v2.3 Máxima diversidade', SEEDS_ALG, s => megaBatch(n, 'quadra', 'diversity', s).map(t => t.numbers)),
    run('v2.3 Recozimento (global)', SEEDS_ALG, s => legacyOptimize(megaBatch(n, 'quadra', 'diversity', s), 'quadra', s).tickets.map(t => t.numbers)),
    run('v3.0 Design + recozimento', SEEDS_ALG, s => optimizePortfolioV3({ count: n, objective: 'quadra', seed: s }).bets)];
  for (const r of list) { r.gainPts = (r.q - base.q) * 100; r.gainRel = r.q / base.q - 1; rows.push(r); }
  console.error(`n=${n} ok`);
}
console.log(`\n## Carteiras de apostas simples (motor ${ENGINE_VERSION})\n`);
console.log('| Método | Apostas | P(Quadra+) | ± (sementes) | P(Quina+) | P(Sena) | Tempo médio | Ganho vs aleatório | Certif. quadra+ / quina+ |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---|');
for (const r of rows) console.log(`| ${r.method} | ${r.n} | ${pct(r.q)} | ${pct(r.qSd)} | ${pct(r.qi, 5)} | 1 em ${Math.round(1 / r.sena).toLocaleString('pt-BR')} | ${r.ms} ms | ${r.gainPts >= 0 ? '+' : ''}${r.gainPts.toFixed(4).replace('.', ',')} p.p. (${(r.gainRel * 100).toFixed(2).replace('.', ',')}%) | ${r.certQ} / ${r.certQi} |`);

// Bolão R$ 1.200: formatos
const formats = [[200, 6], [28, 7], [7, 8], [2, 9]] as const;
const pool: Record<string, unknown>[] = [];
console.log('\n## Bolão R$ 1.200 — formatos otimizados (v3.0, semente 2026)\n');
console.log('| Formato | Custo | Combinações | P(≥1 prêmio) | P(Quina+) | P(Sena) | P(≥2 prêmios) | E[nº de prêmios] |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [n, m] of formats) {
  const r = ev(optimizePortfolioV3({ count: n, pick: m, objective: 'quadra', seed: 2026 }).bets);
  const e = r.expected.quadraPrizes + r.expected.quinaPrizes + r.expected.senaPrizes;
  pool.push({ n, m, ...r.probability, cost: r.cost, sextets: r.sextets, expected: e });
  console.log(`| ${n} × ${m} dezenas | R$ ${r.cost} | ${r.sextets} | ${pct(r.probability.quadraPlus)} | ${pct(r.probability.quinaPlus, 5)} | 1 em ${Math.round(1 / r.probability.sena).toLocaleString('pt-BR')} | ${pct(r.probability.twoOrMorePrizes)} | ${e.toFixed(5).replace('.', ',')} |`);
}

let science: unknown = null;
if (process.argv[2]) {
  const { audit, draws } = auditHistory(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  const tests = randomnessTests(draws), lab = runPredictionLab(draws);
  science = { audit, tests, lab };
  console.log(`\n## Histórico: ${audit.valid} concursos (#${audit.firstContest}–#${audit.lastContest}, último ${audit.lastDate}); faltando desde #1: ${audit.missingCount}\n`);
  console.log('| Teste | Estatística | p | p (Holm) | Observado | Esperado |\n|---|---:|---:|---:|---|---|');
  for (const t of tests.tests) console.log(`| ${t.name} | ${t.statistic.toFixed(2)}${t.df ? ` (gl ${t.df})` : ''} | ${t.pValue.toFixed(4)} | ${t.pHolm!.toFixed(4)} | ${t.observed} | ${t.expected} |`);
  console.log(`\n${tests.summary}\n\n| Modelo (validação ${lab.validation.join('–')}) | Acertos/jogo | z vs 0,6 | Ganho Brier vs uniforme | p Holm |\n|---|---:|---:|---:|---:|`);
  for (const v of lab.validationResults) console.log(`| ${v.label} | ${v.meanHits.toFixed(4)} | ${v.z.toFixed(2)} | ${v.brierGain.toExponential(2)} | ${v.pHolm!.toFixed(3)} |`);
  console.log(`\nTeste (${lab.test.join('–')}), modelo escolhido na validação: ${lab.testResult.label} — ${lab.testResult.meanHits.toFixed(4)} acertos/jogo, z = ${lab.testResult.z.toFixed(2)}, p = ${lab.testResult.p.toFixed(3)}.\n\n**${lab.verdict}**`);
}
writeFileSync('docs/RESULTADOS_3_0.json', JSON.stringify({ engineVersion: ENGINE_VERSION, generatedAt: new Date().toISOString(), seeds: { random: SEEDS_RANDOM, algorithms: SEEDS_ALG }, rows, pool, science }, null, 2));
