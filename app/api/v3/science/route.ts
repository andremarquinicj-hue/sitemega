import { NextResponse } from 'next/server';
import { getAnalysisHistory } from '@/lib/data';
import { auditHistory, randomnessTests } from '@/lib/v3/randomness';
import { runPredictionLab } from '@/lib/v3/prediction-lab';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Auditoria do histórico completo + testes de aleatoriedade + laboratório walk-forward (Mega-Sena). */
export async function GET() {
  try {
    const h = await getAnalysisHistory('megasena');
    const { audit, draws } = auditHistory(
      h.draws.map((d) => ({ contest: d.contest, date: d.date, numbers: d.numbers })),
    );
    const invalid = audit.invalid || audit.conflictingDuplicates.length || audit.dateOrderViolations.length;
    const tests = invalid
      ? { n: draws.length, tests: [], summary: 'Análise suspensa. Corrija registros inconsistentes.' }
      : randomnessTests(draws);
    let lab: ReturnType<typeof runPredictionLab> | null = null,
      labError: string | null = null;
    try {
      if (invalid) throw Error('Corrija o histórico antes do laboratório.');
      lab = runPredictionLab(draws);
    } catch (e) {
      labError = e instanceof Error ? e.message : String(e);
    }
    return NextResponse.json(
      {
        origin: h.origin,
        status: h.status,
        persistent: h.persistent,
        completeScan: h.completeScan,
        sourceError: h.error ?? null,
        audit,
        tests,
        lab,
        labError,
        generatedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=60' } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Falha na análise científica.' },
      { status: 503 },
    );
  }
}
