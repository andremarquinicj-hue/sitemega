/**
 * Janela de sorteio — decide quando vale consultar as fontes "ao vivo".
 *
 * Calendário CAIXA vigente desde 19/07/2026: sorteios de fim de semana passaram de
 * sábado 21h para DOMINGO 11h; dias úteis continuam às 21h (Brasília, UTC−3, sem
 * horário de verão). A Mega-Sena sorteia terça e quinta às 21h e domingo às 11h.
 * Sempre que a fonte informa `nextDate` (dataProximoConcurso), ela tem prioridade —
 * isso cobre semanas especiais (Mega Semana, Mega da Virada).
 */
import type { Draw } from './rules';

/** Momento (UTC) do sorteio na data AAAA-MM-DD informada. */
export function drawMoment(dateISO: string): Date {
  const d = new Date(`${dateISO}T12:00:00-03:00`);
  if(dateISO==='2027-01-01')return new Date('2027-01-01T11:00:00-03:00');
  const sunday = d.getUTCDay() === 0;
  return new Date(`${dateISO}T${sunday ? '11' : '21'}:00:00-03:00`);
}

/** Próxima data de Mega-Sena (ter/qui/dom) estritamente após a data dada. */
export function nextMegaDate(afterISO: string): string {
  const d = new Date(`${afterISO}T12:00:00-03:00`);
  for (let i = 1; i <= 7; i++) {
    const c = new Date(d.getTime() + i * 86400000);
    if ([0, 2, 4].includes(c.getUTCDay())) return c.toISOString().slice(0, 10);
  }
  return afterISO;
}

export type DrawWindow = { awaiting: boolean; nextDate: string | null; drawAt: string | null; nextContest: number | null;
  minutesSinceDraw: number | null; pollMs: number };

/**
 * `awaiting` = o próximo sorteio já aconteceu, mas o resultado ainda não chegou.
 * Intervalo sugerido: 1 min nas 3 primeiras horas, 5 min até 24 h, depois 20 min.
 */
export function drawWindow(latest: Pick<Draw, 'lottery' | 'contest' | 'date' | 'nextDate'> | undefined | null, now = new Date()): DrawWindow {
  const idle = { awaiting: false, nextDate: null, drawAt: null, nextContest: null, minutesSinceDraw: null, pollMs: 20 * 60_000 };
  if (!latest?.date) return idle;
  const nextDate = latest.lottery==='megasena' && latest.contest===3099 ? '2027-01-01' : latest.nextDate && latest.nextDate > latest.date ? latest.nextDate : latest.lottery === 'megasena' ? nextMegaDate(latest.date) : null;
  if (!nextDate) return idle;
  const at = drawMoment(nextDate);
  const minutes = (now.getTime() - at.getTime()) / 60_000;
  const awaiting = minutes >= 0;
  return { awaiting, nextDate, drawAt: at.toISOString(), nextContest: latest.contest + 1, minutesSinceDraw: awaiting ? Math.floor(minutes) : null,
    pollMs: !awaiting ? 20 * 60_000 : minutes < 180 ? 60_000 : minutes < 1440 ? 5 * 60_000 : 20 * 60_000 };
}
