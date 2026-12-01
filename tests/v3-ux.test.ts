import { describe, it, expect } from 'vitest';
import { drawMoment, drawWindow, nextMegaDate } from '../lib/draw-window';
import { mergeSaved, newSyncKey, SYNC_KEY_RE, savedPayloadSchema, type SavedSet } from '../lib/saved';
import { contestSuggestion } from '../lib/v3/suggestion';
import { evaluatePortfolio } from '../lib/v3/exact-evaluator';

const draw = (date: string, nextDate: string | null) => ({ lottery: 'megasena' as const, contest: 3090, date, nextDate });

describe('Janela de sorteio (calendário 2026)', () => {
  it('domingo às 11h e dias úteis às 21h (Brasília)', () => {
    expect(drawMoment('2026-11-29').toISOString()).toBe('2026-11-29T14:00:00.000Z'); // domingo
    expect(drawMoment('2026-12-01').toISOString()).toBe('2026-12-02T00:00:00.000Z'); // terça 21h
  });
  it('próxima Mega-Sena: ter → qui → dom', () => {
    expect(nextMegaDate('2026-12-01')).toBe('2026-12-03');
    expect(nextMegaDate('2026-12-03')).toBe('2026-12-06');
    expect(nextMegaDate('2026-12-06')).toBe('2026-12-08');
  });
  it('antes do sorteio: espera; depois: verifica a cada minuto, depois espaça', () => {
    const d = draw('2026-11-26', '2026-11-29');
    expect(drawWindow(d, new Date('2026-11-29T13:00:00Z')).awaiting).toBe(false);
    const w = drawWindow(d, new Date('2026-11-29T14:20:00Z'));
    expect(w.awaiting).toBe(true); expect(w.pollMs).toBe(60_000); expect(w.nextContest).toBe(3091);
    expect(drawWindow(d, new Date('2026-11-30T02:00:00Z')).pollMs).toBe(300_000);
  });
  it('sem nextDate da fonte, usa o calendário da Mega-Sena', () => {
    expect(drawWindow(draw('2026-12-01', null), new Date('2026-12-04T00:30:00Z')).awaiting).toBe(true);
  });
});

describe('Sincronização de jogos', () => {
  const s = (id: string, created: string, updatedAt?: string, purchased = false): SavedSet =>
    ({ id, name: id, lottery: 'megasena', tickets: [{ numbers: [1, 2, 3, 4, 5, 6] }], created, strategy: 'x', spent: 6, purchased, updatedAt });
  it('união, versão mais recente vence e exclusão prevalece', () => {
    const a = { sets: [s('aaaaaaaa', '2026-11-01'), s('bbbbbbbb', '2026-11-02', '2026-11-05', true)], deleted: [] };
    const b = { sets: [s('bbbbbbbb', '2026-11-02', '2026-11-03'), s('cccccccc', '2026-11-04')], deleted: ['aaaaaaaa'] };
    const m = mergeSaved(a, b);
    expect(m.sets.map(x => x.id)).toEqual(['cccccccc', 'bbbbbbbb']);
    expect(m.sets.find(x => x.id === 'bbbbbbbb')!.purchased).toBe(true);
    expect(mergeSaved(b, a)).toEqual(m); // comutativa
    expect(savedPayloadSchema.safeParse(m).success).toBe(true);
  });
  it('código de sincronização tem formato e entropia esperados', () => {
    let i = 0; const k = newSyncKey(n => Uint8Array.from({ length: n }, () => (i += 7) % 256));
    expect(SYNC_KEY_RE.test(k)).toBe(true);
    expect(SYNC_KEY_RE.test('ABCD-EFGH-IJKL-MNOP-QRST')).toBe(false); // I e O excluídos
  });
});

describe('Sugestão do concurso', () => {
  it('reprodutível por concurso, muda com a variante e os 10 jogos são ótimos', () => {
    const a = contestSuggestion('megasena', 3094), b = contestSuggestion('megasena', 3094), c = contestSuggestion('megasena', 3094, 1);
    expect(a.main).toEqual(b.main); expect(a.main).not.toEqual(c.main);
    const r = evaluatePortfolio(a.coverage.map(numbers => ({ numbers })));
    expect(r.certificates.quadraPlusOptimal).toBe(true);
    expect(r.probability.quadraPlus).toBeCloseTo(a.quadraPlusCoverage!, 15);
  });
  it('outras modalidades: jogo válido', () => {
    const l = contestSuggestion('lotofacil', 3500).main;
    expect(new Set(l).size).toBe(15); expect(l.every(n => n >= 1 && n <= 25)).toBe(true);
  });
});
