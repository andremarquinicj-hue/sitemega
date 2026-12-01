import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { evaluatePortfolio, toSextets } from '@/lib/v3/exact-evaluator';
import { compactReport } from '@/lib/v3/api-shapes';
import { mulberry32, randomSextet } from '@/lib/v3/combinatorics';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const schema = z.object({
  bets: z.array(z.array(z.number().int().min(1).max(60)).min(6).max(20)).min(1).max(1000),
  compareRandom: z.number().int().min(0).max(5).default(3),
}).strict();

/** Simulador de cobertura: probabilidades EXATAS de qualquer conjunto de apostas. */
export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Apostas inválidas.', details: parsed.error.flatten() }, { status: 400 });
  try {
    const bets = parsed.data.bets.map(numbers => ({ numbers }));
    const report = evaluatePortfolio(bets);
    const n = toSextets(bets).length;
    const random = [] as ReturnType<typeof compactReport>[];
    const U = Array.from({ length: 60 }, (_, i) => i + 1);
    for (let r = 0; r < parsed.data.compareRandom && n <= 400; r++) {
      const rng = mulberry32(9001 + r), seen = new Set<string>(), t: number[][] = [];
      while (t.length < n) { const s = randomSextet(U, rng); const k = s.join(','); if (!seen.has(k)) { seen.add(k); t.push(s); } }
      random.push(compactReport(evaluatePortfolio(t.map(numbers => ({ numbers })))));
    }
    const rq = random.length ? random.reduce((a, r) => a + r.probability.quadraPlus, 0) / random.length : null;
    return NextResponse.json({ report: compactReport(report), randomSameSize: random.map(r => ({ quadraPlus: r.probability.quadraPlus, quinaPlus: r.probability.quinaPlus, sena: r.probability.sena })),
      gainVsRandom: rq === null ? null : { quadraAbsPoints: (report.probability.quadraPlus - rq) * 100, quadraRelative: report.probability.quadraPlus / rq - 1 },
      note: 'Comparação aleatória com o mesmo número de apostas SIMPLES equivalentes (sementes 9001+). Probabilidades exatas por enumeração.' },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Falha na avaliação.' }, { status: 422 });
  }
}
