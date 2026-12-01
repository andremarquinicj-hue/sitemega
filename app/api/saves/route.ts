import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { mergeSaved, savedPayloadSchema, SYNC_KEY_RE, type SavedPayload } from '@/lib/saved';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const MAX_BYTES = 1_500_000;

/**
 * Sincronização de "Meus jogos" entre aparelhos, sem conta de usuário.
 * O cliente envia o código no cabeçalho `x-sync-key`; o servidor guarda apenas SHA-256(código).
 * POST = mesclar (união por id + exclusões) e devolver o estado convergido.
 */
export async function POST(request: NextRequest) {
  const key = request.headers.get('x-sync-key') ?? '';
  if (!SYNC_KEY_RE.test(key)) return NextResponse.json({ error: 'Código de sincronização inválido.' }, { status: 400 });
  const client = db();
  if (!client) return NextResponse.json({ error: 'Sincronização indisponível: banco de dados não configurado.' }, { status: 503 });
  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: 'Conjunto grande demais para sincronizar.' }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 }); }
  const parsed = savedPayloadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos.', details: parsed.error.flatten() }, { status: 400 });
  const id = createHash('sha256').update(key).digest('hex');
  try {
    const row = await client.savedSync.findUnique({ where: { id } });
    const current = row ? savedPayloadSchema.safeParse(row.payload) : null;
    const merged: SavedPayload = mergeSaved(current?.success ? current.data : { sets: [], deleted: [] }, parsed.data as SavedPayload);
    const saved = await client.savedSync.upsert({ where: { id }, create: { id, payload: merged }, update: { payload: merged, version: { increment: 1 } } });
    return NextResponse.json({ ...merged, version: saved.version, updatedAt: saved.updatedAt.toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error && /SavedSync|does not exist/i.test(e.message) ? 'Tabela de sincronização ausente: rode `npm run db:migrate`.' : 'Falha ao sincronizar.' }, { status: 500 });
  }
}
