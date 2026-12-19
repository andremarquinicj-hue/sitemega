import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runEngine } from '@/lib/v3/engine';
import { compactEngine } from '@/lib/v3/api-shapes';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const schema = z.object({
  count: z.number().int().min(1).max(1000).optional(),
  budget: z.number().finite().min(6).max(100000).optional(),
  pick: z.number().int().min(6).max(10).default(6),
  objective: z.enum(['quadra', 'quina', 'sena']).default('quadra'),
  preference: z.enum(['diversity', 'concentration']).default('diversity'),
  concentrationSize: z.number().int().min(7).max(59).optional(),
  universe: z.array(z.number().int().min(1).max(60)).min(7).max(60).optional(),
  seed: z.number().int().min(-2147483648).max(2147483647).optional(),
  avoidPopular: z.boolean().default(false),
  lastDraw: z.array(z.number().int().min(1).max(60)).length(6).optional(),
}).strict().refine(v => v.count !== undefined || v.budget !== undefined, { message: 'Informe quantidade ou orçamento.' });

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Parâmetros inválidos.', details: parsed.error.flatten() }, { status: 400 });
  try {
    const seed = parsed.data.seed ?? ((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) | 0);
    const result = runEngine({ ...parsed.data, seed });
    return NextResponse.json(compactEngine(result), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Falha no otimizador.' }, { status: 422 });
  }
}
