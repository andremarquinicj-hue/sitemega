import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { planPool, CAIXA_POOL_RULES_2026, MEGA_DA_VIRADA_2026 } from '@/lib/v3/pool-planner';
import { optimizePortfolioV3 } from '@/lib/v3/optimizer';
import { evaluatePortfolio } from '@/lib/v3/exact-evaluator';
import { compactReport } from '@/lib/v3/api-shapes';
import { C } from '@/lib/v3/combinatorics';

export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const schema = z
  .object({
    participants: z.number().int().min(1).max(100),
    perPerson: z.number().finite().min(1).max(10000),
    objective: z.enum(['quadra', 'quina', 'sena']).default('quadra'),
    picks: z.array(z.number().int().min(6).max(10)).min(1).max(5).default([6, 7, 8, 9, 10]),
    avoidPopular: z.boolean().default(false),
    seed: z.number().int().min(-2147483648).max(2147483647).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: 'Parâmetros inválidos.', details: parsed.error.flatten() },
      { status: 400 },
    );
  try {
    const { participants, perPerson, objective, picks } = parsed.data;
    const seed = parsed.data.seed ?? (Date.now() ^ Math.floor(Math.random() * 2 ** 31)) | 0;
    const plan = planPool(participants, perPerson, picks);
    const portfolios: Record<
      number,
      {
        bets: number[][];
        report: ReturnType<typeof compactReport>;
        energyZero: boolean;
        popularBets?: number;
      }
    > = {};
    for (const pick of [...new Set(plan.options.map((o) => o.pick))]) {
      const bets = plan.options.find((o) => o.pick === pick)!.bets;
      if (bets * C(pick, 6) > 1000) continue;
      const opt = optimizePortfolioV3({
        count: bets,
        pick,
        objective,
        seed,
        avoidPopular: pick === 6 && parsed.data.avoidPopular,
      });
      portfolios[pick] = {
        bets: opt.bets,
        report: compactReport(evaluatePortfolio(opt.bets.map((numbers) => ({ numbers })))),
        energyZero: opt.trace.energyZero,
        popularBets: opt.trace.popularBets,
      };
    }
    return NextResponse.json(
      { seed, rules: CAIXA_POOL_RULES_2026, virada: MEGA_DA_VIRADA_2026, plan, portfolios },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Falha no planejamento.' },
      { status: 422 },
    );
  }
}
