/** Jogos salvos: tipo compartilhado, validação e mesclagem determinística (sincronização entre aparelhos). */
import { z } from 'zod';
import { LOTTERY_KEYS, type LotteryKey, type Ticket } from './rules';

export type SavedSet = { id: string; name: string; lottery: LotteryKey; tickets: Ticket[]; created: string; strategy: string; spent: number;
  purchased: boolean; targetContest?: number; updatedAt?: string };
export type SavedPayload = { sets: SavedSet[]; deleted: string[] };

const ticket = z.object({ numbers: z.array(z.number().int().min(0).max(99)).max(50), extra: z.string().max(80).optional(),
  columns: z.array(z.array(z.number().int().min(0).max(9)).max(10)).max(7).optional() });
export const savedSetSchema = z.object({
  id: z.string().min(8).max(64), name: z.string().max(120), lottery: z.enum(LOTTERY_KEYS as unknown as [LotteryKey, ...LotteryKey[]]),
  tickets: z.array(ticket).max(1000), created: z.string().max(40), strategy: z.string().max(200), spent: z.number().finite().min(0).max(10_000_000),
  purchased: z.boolean(), targetContest: z.number().int().positive().optional(), updatedAt: z.string().max(40).optional(),
});
export const savedPayloadSchema = z.object({ sets: z.array(savedSetSchema).max(300), deleted: z.array(z.string().max(64)).max(5000) });

const stamp = (s: SavedSet) => s.updatedAt ?? s.created;
/** União por id; em conflito vence a versão editada por último; exclusões (tombstones) sempre prevalecem. */
export function mergeSaved(a: SavedPayload, b: SavedPayload): SavedPayload {
  const deleted = [...new Set([...a.deleted, ...b.deleted])].slice(-5000);
  const gone = new Set(deleted);
  const byId = new Map<string, SavedSet>();
  for (const s of [...a.sets, ...b.sets]) {
    if (gone.has(s.id)) continue;
    const cur = byId.get(s.id);
    if (!cur || stamp(s) > stamp(cur)) byId.set(s.id, s);
  }
  const sets = [...byId.values()].sort((x, y) => y.created.localeCompare(x.created)).slice(0, 300);
  return { sets, deleted };
}

/** Código de sincronização: 5 blocos de 4 caracteres (alfabeto de 32 símbolos ⇒ 100 bits). */
export const SYNC_KEY_RE = /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){4}$/;
export function newSyncKey(random: (n: number) => Uint8Array): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = random(20);
  const chars = Array.from(bytes, b => alphabet[b % 32]).join('');
  return chars.match(/.{4}/g)!.join('-');
}
