-- LottoMind 3.0: tabela NOVA e independente para sincronizar jogos salvos.
-- Migração aditiva: não altera nem lê as tabelas "Draw" e "SyncRun"; reversível com DROP TABLE "SavedSync".
CREATE TABLE IF NOT EXISTS "SavedSync" (
  "id" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SavedSync_pkey" PRIMARY KEY ("id")
);
