# LottoMind AI

Plataforma de análise científica de loterias da CAIXA (foco em Mega-Sena e Mega da Virada) em **Next.js 15 + TypeScript + Prisma/PostgreSQL (Neon) + Vercel**.

> A chance de Sena de N apostas distintas é sempre N / 50.063.860, e cada dezena tem 10% de chance em todo sorteio. O LottoMind não prevê números: ele organiza as apostas para **maximizar a cobertura** (chance de pelo menos uma quadra ou quina) e mostra probabilidades **exatas**. Nos testes do histórico real, nenhum modelo preditivo superou o acaso.

## O que tem
- **Início:** próximo concurso, último resultado, sugestão do concurso (1 jogo ou 10 jogos com ótimo certificado), destaques do histórico e qualidade dos dados.
- **LottoMind 3.0:** otimizador com probabilidades exatas e certificados, simulador de cobertura de qualquer conjunto, bolão da Virada (regras 2026), auditoria e testes de aleatoriedade.
- **Gerador, análise estatística, Monte Carlo, backtesting, conferência de prêmios.**
- **Meus jogos** com sincronização entre aparelhos por código (sem login).

## Rodar localmente
```bash
npm install
cp .env.example .env      # DATABASE_URL e CRON_SECRET (opcionais localmente)
npx prisma generate
npm run db:migrate         # se houver banco
npm run dev
```

## Testes
```bash
npm test                   # 130 testes (inclui força bruta sobre os 50.063.860 resultados)
npm run lint               # tsc
npm run build
npm run experiments:v3 -- historico.json   # tabelas do relatório científico
```

## Deploy (Vercel)
Variáveis: `DATABASE_URL`, `CRON_SECRET` (≥ 16 caracteres). Rode `npm run db:migrate` contra o Neon ao atualizar (a 3.1 adiciona a tabela `SavedSync`).

### Atualização rápida após o sorteio
O plano Hobby da Vercel só permite cron **uma vez por dia** (`vercel.json`). Para o site atualizar minutos depois do sorteio:
1. **GitHub Actions (incluído):** `.github/workflows/sync-sorteios.yml` chama `/api/sync` a cada 10 min nas janelas de sorteio. Cadastre os secrets `SITE_URL` e `CRON_SECRET` no repositório.
2. **Ou cron-job.org (grátis, a cada 1–5 min):** URL `https://SEU-SITE/api/sync?lottery=megasena`, cabeçalho `Authorization: Bearer SEU_CRON_SECRET`, nos horários de sorteio.
3. **Ou Vercel Pro:** cron por minuto direto no `vercel.json`.

Além disso, o próprio site, quando detecta que o sorteio já ocorreu, consulta as fontes sem cache e verifica a cada 1 minuto no navegador.

## Documentação
- `docs/LOTTOMIND_3_0.md` — relatório científico, arquitetura, resultados
- `ATUALIZAR_GITHUB.md` — branch, preview e migração
- `CHANGELOG.md` — histórico de versões

Jogue com responsabilidade: apenas maiores de 18 anos. O LottoMind não compra nem registra apostas e não tem vínculo com a CAIXA.
