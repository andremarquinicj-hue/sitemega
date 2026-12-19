import { fetchCaixa, fetchMegaHistory } from './caixa';
import { db, readDb, readDbHistory, upsertDraw } from './db';
import { Draw, LotteryKey } from './rules';
import { drawWindow } from './draw-window';
async function fetchRecent(lottery: LotteryKey, last: number, count: number): Promise<Draw[]> {
  if (lottery === 'megasena') {
    try {
      const items = await fetchMegaHistory(count + 20);
      return items.filter((x) => x.contest <= last).slice(0, count);
    } catch (error) {
      console.warn('Histórico Mega alternativo indisponível', error);
    }
  }
  const ids = Array.from({ length: Math.min(count, last) }, (_, i) => last - i).filter((x) => x > 0);
  const results: Draw[] = [];
  for (let start = 0; start < ids.length; start += 5) {
    const chunk = await Promise.allSettled(ids.slice(start, start + 5).map((id) => fetchCaixa(lottery, id)));
    for (const res of chunk) if (res.status === 'fulfilled') results.push(res.value);
  }
  return results;
}
export async function getResults(
  lottery: LotteryKey,
  limit = 60,
): Promise<{
  draws: Draw[];
  status: 'online' | 'cached' | 'unavailable';
  error?: string;
  persistent: boolean;
  lastSync?: string;
}> {
  let cached: Draw[] = [];
  let dbError = '';
  try {
    cached = await readDb(lottery, limit);
  } catch (e) {
    dbError = e instanceof Error ? e.message : String(e);
  }
  let latest: Draw | null = null,
    error = '';
  try {
    latest = await fetchCaixa(lottery);
    // Se o próximo sorteio já ocorreu (data informada pela própria fonte), a resposta
    // em cache (até 10 min) pode estar velha: consulta novamente sem cache.
    if (drawWindow(latest).awaiting) {
      try {
        const fresh = await fetchCaixa(lottery, undefined, { fresh: true });
        if (fresh.contest >= latest.contest) latest = fresh;
      } catch {
        /* mantém o cache */
      }
    }
    if (db()) await upsertDraw(latest).catch((e) => console.error('Persistência falhou', e));
  } catch (e) {
    error = e instanceof Error ? e.message : 'Erro na fonte';
  }
  let draws = [...cached];
  if (latest) {
    draws = [latest, ...cached.filter((d) => d.contest !== latest!.contest)];
    if (cached.length < Math.min(limit, 20)) {
      // Modo sem DB ou instalação recém-iniciada: busca recente em lotes, sem inventar resultados.
      const remote = await fetchRecent(lottery, latest.contest, Math.min(limit, 30));
      // Preserve resultados detalhados sobre históricos compactos sem premiações.
      const map = new Map(remote.concat(draws).map((d) => [d.contest, d]));
      draws = [...map.values()].sort((a, b) => b.contest - a.contest);
      if (db())
        for (const d of remote) {
          if (d.contest !== latest.contest && !cached.some((row) => row.contest === d.contest)) {
            await db()!
              .draw.createMany({
                skipDuplicates: true,
                data: [
                  {
                    id: d.lottery + '-' + d.contest,
                    lottery: d.lottery,
                    contest: d.contest,
                    date: new Date(d.date + 'T12:00:00Z'),
                    numbers: d.numbers,
                    source: d.source,
                    payouts: d.payouts,
                    extra: d.extra,
                    secondNumbers: d.secondNumbers ?? undefined,
                    prizeEstimate: d.prizeEstimate,
                    nextDate: d.nextDate ? new Date(d.nextDate + 'T12:00:00Z') : null,
                  },
                ],
              })
              .catch((e) => console.error('Histórico não gravado', e));
          }
        }
    }
  }
  draws.sort((a, b) => b.contest - a.contest);
  const isOlder = !!latest && draws.length > 0 && latest.contest < draws[0].contest;
  return {
    draws: draws.slice(0, limit),
    status: latest && !isOlder ? 'online' : draws.length ? 'cached' : 'unavailable',
    error:
      error || dbError || (isOlder ? 'Fonte alternativa atrás do último concurso armazenado' : undefined),
    persistent: !!db() && !dbError,
    lastSync: draws.length ? draws[0].fetchedAt : undefined,
  };
}

export type AnalysisHistory = Awaited<ReturnType<typeof getResults>> & {
  origin: 'postgresql' | 'limited-fallback';
  completeScan: boolean;
};
/** Loads all locally saved contests for server-side analyses. The already
 * existing results endpoint stays small for mobile users. When DB is down or
 * unconfigured, mark the sample as limited instead of claiming full history.
 */
export async function getAnalysisHistory(lottery: LotteryKey): Promise<AnalysisHistory> {
  if (!db()) {
    const limited = await getResults(lottery, 200);
    return { ...limited, origin: 'limited-fallback', completeScan: false };
  }
  // Also attempts to persist the newest draw when the source is accessible.
  const newest = await getResults(lottery, 1);
  try {
    const full = await readDbHistory(lottery);
    const map = new Map<number, Draw>();
    for (const item of [...full, ...newest.draws]) map.set(item.contest, item);
    const draws = [...map.values()].sort((a, b) => b.contest - a.contest);
    return {
      draws,
      status: newest.status === 'online' ? 'online' : draws.length ? 'cached' : 'unavailable',
      error: newest.error,
      persistent: true,
      lastSync: draws[0]?.fetchedAt,
      origin: 'postgresql',
      completeScan: full.length < 10000,
    };
  } catch (e) {
    const limited = await getResults(lottery, 200);
    return {
      ...limited,
      error: [newest.error, e instanceof Error ? e.message : String(e)].filter(Boolean).join(' | '),
      origin: 'limited-fallback',
      completeScan: false,
    };
  }
}
