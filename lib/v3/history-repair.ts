import raw from '../../data/mega-3099.json';
import { auditHistory, type HistoryDraw } from './randomness';

export function snapshot() {
  const rows = raw.map(([contest, date, numbers]) => ({ contest, date, numbers })) as HistoryDraw[];
  const { audit, draws } = auditHistory(rows);
  if (!audit.completeFromContest1 || audit.lastContest !== 3099 || audit.duplicatesRemoved)
    throw Error('Arquivo histórico inconsistente');
  return draws;
}
export function compareArchive(rows: HistoryDraw[]) {
  const { draws, audit } = auditHistory(rows);
  if (audit.invalid || audit.duplicatesRemoved || audit.dateOrderViolations.length)
    throw Error('Revise datas, duplicatas e registros inválidos antes de completar a base.');
  const byId = new Map(draws.map((d) => [d.contest, d]));
  const missing: HistoryDraw[] = [],
    conflicts: number[] = [];
  for (const d of snapshot()) {
    const other = byId.get(d.contest);
    if (!other) missing.push(d);
    else if (other.date !== d.date || other.numbers.join() !== d.numbers.join()) conflicts.push(d.contest);
  }
  return { missing, conflicts };
}
