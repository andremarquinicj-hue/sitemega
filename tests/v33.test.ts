import { it, expect, describe, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/v3/pool/route';
import { legacyPacking94, design375, pairPacking } from '../lib/v3/designs';
import { upperQuadra, randomCoverage } from '../lib/v3/coverage';
import { planPool, formatRules, receiptSizes } from '../lib/v3/pool-planner';
import { evaluatePortfolio, overlapProfile } from '../lib/v3/exact-evaluator';
import { optimizePortfolioV3 } from '../lib/v3/optimizer';
import { hitTails, binomialTail } from '../lib/v3/null-tests';
import { runPredictionLab } from '../lib/v3/prediction-lab';
import { auditHistory } from '../lib/v3/randomness';
import { compareArchive, snapshot } from '../lib/v3/history-repair';
import { drawWindow } from '../lib/draw-window';
import { fetchCaixa } from '../lib/caixa';
import { runEngine } from '../lib/v3/engine';
import { C, outcomesWithHits } from '../lib/v3/combinatorics';
const ev = (t: number[][]) => evaluatePortfolio(t.map((numbers) => ({ numbers })));
afterEach(() => vi.unstubAllGlobals());
describe('Certificados combinatórios 3.3', () => {
  it('atinge Johnson em 60 pontos e preserva a construção anterior', () => {
    expect(legacyPacking94()).toHaveLength(94);
    expect(overlapProfile(legacyPacking94()).maxIntersection).toBe(1);
    const b = pairPacking();
    expect(b).toHaveLength(110);
    expect(overlapProfile(b).maxIntersection).toBe(1);
    for (let i = 1; i <= 60; i++) expect(b.filter((r) => r.includes(i))).toHaveLength(11);
  });
  it('375 sem triplas repetidas e com 315 pares de multiplicidade 4', () => {
    const d = design375(),
      pairs = new Map<number, number>();
    for (const b of d)
      for (const x of b)
        for (const y of b) if (x < y) pairs.set(61 * x + y, (pairs.get(61 * x + y) ?? 0) + 1);
    expect([...pairs.values()].filter((x) => x === 4)).toHaveLength(315);
    expect([...pairs.values()].filter((x) => x === 3)).toHaveLength(1455);
    expect(overlapProfile(d).maxIntersection).toBe(2);
    expect(upperQuadra(375)).toBe(8058714);
    expect(randomCoverage(375)).toBeCloseTo(0.15062345881328573, 13);
  });
  it('API do bolão reproduz a enumeração independente com filtro ligado', async () => {
    const response = await POST(
      new NextRequest('https://test.local/api/v3/pool', {
        method: 'POST',
        body: JSON.stringify({
          participants: 15,
          perPerson: 150,
          picks: [6],
          seed: 3100,
          avoidPopular: true,
        }),
      }),
    );
    expect(response.status).toBe(200);
    const { bets, report: r } = (await response.json()).portfolios[6];
    expect(bets).toHaveLength(375);
    expect(r.cost).toBe(2250);
    expect(r.favorable).toMatchObject({ quadraPlus: 7946755, quinaPlus: 121875, sena: 375 });
    expect(r.prizedBetsDistribution.map((d: { outcomes: number }) => d.outcomes)).toEqual([
      42117105, 7722945, 223125, 685,
    ]);
    expect(r.certificates.quinaPlusOptimal).toBe(true);
    expect(r.certificates.quadraPlusOptimal).toBe(false);
  });
  it('outra semente, sem filtro, mantém a cobertura', () => {
    const a = optimizePortfolioV3({ count: 375, objective: 'sena', seed: 98 });
    expect(ev(a.bets).favorable.quadraPlus).toBe(7946755);
  });
  it('não trunca a distribuição em 65 prêmios', () => {
    const r = ev([Array.from({ length: 10 }, (_, i) => i + 1)]);
    expect(r.prizedBetsDistribution.at(-1)?.k).toBe(115);
    expect(r.prizedBetsDistribution.reduce((s, d) => s + d.k * d.outcomes, 0)).toBe(210 * 21790);
  });
  it('rejeita a sobreposição forçada antes do recozimento', () => {
    expect(() =>
      runEngine({ count: 2, pick: 7, universe: [1, 2, 3, 4, 5, 6, 7, 8], objective: 'quina' }),
    ).toThrow(/insuficiente/);
  });
});
describe('Cotas da família', () => {
  it('considera tabela e distribuição por recibo', () => {
    const x = planPool(15, 150, [6, 7, 8, 9, 10]).options.filter((o) => o.mode === 'bolao-caixa');
    expect(x.map((o) => o.officialQuotaCompliant)).toEqual([false, true, true, true, true]);
    expect(x[1].receipts.map((r) => r.bets)).toEqual([10, 10, 10, 10, 10, 3]);
    expect(x[1].receipts.at(-1)?.quotaValue).toBe(8.4);
    expect(formatRules(7).maxQuotas).toBe(50);
    expect(formatRules(10).minQuota).toBe(12.6);
    expect(receiptSizes(11, 10, 3)).toEqual([8, 3]);
  });
  it.each([
    [7, 53],
    [8, 13],
    [9, 4],
    [10, 1],
  ])('atinge o limite por volante de %i dezenas', (m, n) => {
    const opt = optimizePortfolioV3({ count: n, pick: m, seed: 13, objective: 'quadra' });
    const r = ev(opt.bets);
    expect(r.favorable.quadraPlus).toBe(n * [4, 5, 6].reduce((s, h) => s + outcomesWithHits(m, h), 0));
    expect(r.favorable.quinaPlus).toBe(n * (outcomesWithHits(m, 5) + C(m, 6)));
    expect(r.favorable.sena).toBe(n * C(m, 6));
  });
});
describe('Histórico e validação', () => {
  it('não sobrescreve registros e encontra conflitos', () => {
    const d = snapshot().slice(1824);
    expect(compareArchive(d).missing).toHaveLength(1824);
    expect(compareArchive(snapshot()).missing).toHaveLength(0);
    expect(compareArchive([{ ...d[0], numbers: [1, 2, 3, 4, 5, 6] }]).conflicts).toEqual([1825]);
    expect(auditHistory([{ ...d[0], date: '2026-02-31' }]).audit.invalid).toBe(1);
  });
  it('rejeita lacunas e ordem inversa', () => {
    const d = snapshot().slice(0, 350);
    d.splice(222, 1);
    expect(() => runPredictionLab(d)).toThrow(/lacunas/);
    expect(() => runPredictionLab(d.reverse())).toThrow(/ordem/);
  });
  it('confere caudas por enumeração para um jogo e a binomial', () => {
    expect(hitTails(1)[4]).toBeCloseTo(21790 / 50063860, 14);
    expect(binomialTail(2, 0.5, 1)).toBeCloseTo(0.5, 13);
  });
  it('sexta especial a partir de 14 UTC, inclusive sem próxima data', () => {
    const w = drawWindow(
      { lottery: 'megasena', contest: 3099, date: '2026-12-15', nextDate: null },
      new Date('2027-01-01T14:00:00Z'),
    );
    expect(w.awaiting).toBe(true);
    expect(w.drawAt).toBe('2027-01-01T14:00:00.000Z');
  });
  it('não aceita resposta de outro concurso', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue({
          ok: true,
          json: async () => ({ numero: 3, dataApuracao: '18/03/1996', listaDezenas: [1, 2, 3, 4, 5, 6] }),
        }),
    );
    await expect(fetchCaixa('megasena', 2)).rejects.toThrow(/difere/);
  });
});
import { parseBets } from '../lib/v3/parse-bets';
it('importa os dois CSV sem interpretar o índice como dezena', () => {
  expect(parseBets('\uFEFFJogo;D1;D2;D3;D4;D5;D6\r\n1;01;02;03;04;05;06')).toEqual([[1, 2, 3, 4, 5, 6]]);
  expect(parseBets('jogo;dezenas\n1;01 02 03 04 05 06')).toEqual([[1, 2, 3, 4, 5, 6]]);
  expect(() => parseBets('jogo;dezenas\n2;01 02 03 04 05 06')).toThrow(/ausente/);
});
