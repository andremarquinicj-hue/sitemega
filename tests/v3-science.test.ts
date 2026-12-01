import { describe, it, expect } from 'vitest';
import { chiSquarePValue, holm, normalCdf } from '../lib/v3/stats-math';
import { auditHistory, randomnessTests, exactSumDistribution, type HistoryDraw } from '../lib/v3/randomness';
import { runPredictionLab } from '../lib/v3/prediction-lab';
import { mulberry32, randomSextet } from '../lib/v3/combinatorics';

const U = Array.from({ length: 60 }, (_, i) => i + 1);
function fake(n: number, seed: number, bias = false): HistoryDraw[] {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => {
    let numbers = randomSextet(U, rng);
    if (bias && !numbers.includes(1) && rng() < 0.08) numbers = [1, ...numbers.slice(1)].sort((a, b) => a - b);
    return { contest: i + 1, date: `2020-01-${String(1 + (i % 28)).padStart(2, '0')}`, numbers };
  }).map((d, i) => ({ ...d, date: new Date(Date.UTC(2000, 0, 1 + i * 3)).toISOString().slice(0, 10) }));
}

describe('Funções estatísticas', () => {
  it('p-valores qui-quadrado e normal conferem com tabelas', () => {
    expect(chiSquarePValue(3.841, 1)).toBeCloseTo(0.05, 3);
    expect(chiSquarePValue(77.93, 59)).toBeCloseTo(0.05, 2);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
  });
  it('Holm é monótono e conservador', () => {
    const adj = holm([0.01, 0.04, 0.03, 0.5]);
    expect(adj[0]).toBeCloseTo(0.04, 10); expect(adj[2]).toBeCloseTo(0.09, 10); expect(adj[1]).toBeCloseTo(0.09, 10); expect(adj[3]).toBe(0.5);
  });
  it('distribuição exata da soma: total 1 e média 183', () => {
    const d = exactSumDistribution();
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(d.reduce((a, p, s) => a + p * s, 0)).toBeCloseTo(183, 9);
  });
});

describe('Auditoria do histórico', () => {
  it('deduplica, detecta divergências e lacunas desde o concurso 1', () => {
    const base = fake(20, 1).filter(d => d.contest !== 7 && d.contest > 3);
    const dup = { ...base[0] }, conflict = { ...base[1], numbers: [1, 2, 3, 4, 5, 6] };
    const { audit, draws } = auditHistory([...base, dup, conflict, { contest: 99, date: 'x', numbers: [1, 1, 2, 3, 4, 5] }]);
    expect(draws.length).toBe(16);
    expect(audit.duplicatesRemoved).toBe(2);
    expect(audit.conflictingDuplicates).toEqual([base[1].contest]);
    expect(audit.invalid).toBe(1);
    expect(audit.missingCount).toBe(4); // 1,2,3,7
    expect(audit.completeFromContest1).toBe(false);
  });
});

describe('Testes de aleatoriedade', () => {
  it('dados uniformes simulados não são rejeitados após Holm', () => {
    const r = randomnessTests(fake(2000, 5));
    expect(r.tests.length).toBe(9);
    expect(r.tests.every(t => (t.pHolm ?? 1) >= 0.05)).toBe(true);
  });
  it('viés artificial na dezena 01 é detectado', () => {
    const r = randomnessTests(fake(3000, 6, true));
    const freq = r.tests.find(t => t.id === 'max-number-z')!;
    expect(freq.pHolm!).toBeLessThan(0.05);
  });
});

describe('Laboratório de previsão sem vazamento', () => {
  it('alterar concursos FUTUROS não muda avaliações do passado', () => {
    const a = fake(700, 9), b = a.map(d => ({ ...d, numbers: [...d.numbers] }));
    for (let i = 600; i < 700; i++) b[i].numbers = randomSextet(U, mulberry32(i));
    const ra = runPredictionLab(a, { warmup: 200 }), rb = runPredictionLab(b, { warmup: 200 });
    // validação usa 200..449: idêntica
    expect(rb.validationResults.map(v => v.meanHits)).toEqual(ra.validationResults.map(v => v.meanHits));
  });
  it('em sorteios uniformes nenhum modelo é declarado preditivo', () => {
    const r = runPredictionLab(fake(1500, 10), { warmup: 300 });
    expect(r.verdict).toMatch(/Nenhum modelo|inconsistente/);
  });
});
