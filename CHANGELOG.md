# Histórico de versões — LottoMind AI

## 3.3.0 — 17/12/2026
- Desenhos de 110 e 375, limite refinado, distribuição completa e média aleatória exata.
- Regras por formato, filtro experimental opcional, recibos balanceados e conferência de CSV.
- Correção da janela do concurso 3100, histórico verificável, reparo por CLI e cron com busca de lacunas.
- Laboratório cronológico com caudas por convolução e testes de dependência recalibrados.
- As notas de versões anteriores refletem a documentação da época. Não há economia comprovada no rateio.

## 3.2.0 — 15/12/2026
- Filtro **anti-divisão** (`lib/v3/popularity.ts`): penaliza combinações com perfil popular (datas ≤ 31, sequências, progressões, colunas/linhas do volante, múltiplos de 5, último sorteio, sugestão pública). Não altera probabilidades; reduz a chance de dividir o prêmio. Ligado por padrão no Otimizador 3.0 e no bolão.
- Motor: carteiras > 200 apostas usam 3 réplicas aleatórias e dispensam a comparação 2.3 (cabe no limite de 60 s da Vercel).
- 3.1.1: Mês/Time não é mais gravado em jogos de outras modalidades; versão no menu.

## 3.1.0 — 29/11/2026
- Nova página inicial: próximo concurso com contagem regressiva, último resultado com rateios, **sugestão do sistema** por concurso (1 jogo ou 10 jogos de cobertura máxima, reprodutível), dezenas em destaque (rotuladas como curiosidade) e indicador de completude do histórico.
- Atualização rápida após o sorteio: janela de sorteio (calendário 2026: ter/qui 21h, dom 11h), consulta sem cache das fontes quando o resultado é esperado, CDN de 20 s nessa janela, verificação no navegador a cada 1 min e workflow do GitHub Actions chamando `/api/sync` a cada 10 min nas janelas de sorteio.
- “Meus jogos” sincronizados entre aparelhos por código secreto (nova tabela `SavedSync`, migração aditiva).
- Refatoração: `components/ui.tsx`, `HomeOverview.tsx`, `SavedSets.tsx`, `useSavedSync.ts`; Dashboard menor.
- Fibonacci e numerologia separadas como “só por diversão” no gerador.
- README enxuto; histórico movido para este arquivo.

## 3.0.0 — 29/11/2026
Scientific Optimization Engine: avaliador exato, certificados de ótimo (1–94 apostas), packing TD(6,9), otimizador design+recozimento, planejador de bolão 2026, auditoria do histórico desde o #1, 9 testes de aleatoriedade com Holm, laboratório walk-forward. Ver `docs/LOTTOMIND_3_0.md`.

---

## Versões anteriores (README original até a 2.3)



# LottoMind AI 2.3 — Modo Automático Científico

**Novo:** certificação de cobertura ótima para 1–10 apostas simples, comparação matemática automática entre seis métodos para conjuntos maiores, presets semanais e familiares, seleção do objetivo Quadra/Quina/Sena, chances exatas de carteiras de até 500 sextetos e registro de concurso opcional para conferência.

Leia [o relatório matemático](docs/RELATORIO_CIENTIFICO_2_3.md) e [o guia de atualização](ATUALIZAR_GITHUB.md).

**Atenção:** nenhuma IA, frequência, numerologia ou fechamento torna uma combinação individual mais provável em sorteios independentes. O projeto não executa apostas e não garante premiação. O histórico do Neon não foi modificado.

---

# LottoMind AI 2.2 — Pesquisa Combinatória e Bolões

**Nova versão implementada:** 2 modos de pesquisa combinatória por busca local/recozimento simulado, comparados com 4 estratégias anteriores com cálculo exato de chances conjuntas de quadra+, quina+ e Sena. Suporta 200 apostas simples ou volantes de 7 dezenas; simulações reproduzíveis por semente; interface mobile, CSV e jogos salvos preservados.

Leia [a pesquisa e resultados](docs/PESQUISA_COMBINATORIA_GLOBAL_2_2.md), [os testes e pendências](docs/VALIDACAO_V2_2.md) e [a atualização do GitHub](ATUALIZAR_GITHUB.md).

**Aviso importante:** otimizar a distribuição dos bilhetes para premiações menores não aumenta a chance da Sena com o mesmo número de combinações distintas. Não é método preditivo e não promete lucro ou prêmio. A versão 2.2 não altera o banco Neon nem substitui o importador resiliente.

---

# LottoMind AI 2.1 — Mega da Virada e Comparador de Bolões

Esta versão inclui **um comparador matemático de quatro métodos** com cálculos exatos da probabilidade conjunta de quadra+/quina+/Sena, simulação de orçamento de grupos, formatos de registro e exportação CSV. Consulte [a documentação especial](docs/MEGA_DA_VIRADA_2026.md) e [o roteiro de atualização](ATUALIZAR_GITHUB.md).

**Aviso:** o aplicativo não vende apostas, não oferece previsão de números e não comprova a compra de cotas. O histórico consultado do Neon serve a um diagnóstico retrospectivo, não prova capacidade preditiva. Preços e regras: consulte sempre a CAIXA.

---

# LottoMind AI 2.0.1 — Histórico completo no Neon (25/11/2026)

**Esta atualização implementa a análise do histórico persistido no servidor.** O aplicativo lê por paginação até 10.000 concursos por modalidade (incluindo os 1.266 da Mega-Sena e 956 da Lotofácil registrados nos seus últimos prints, caso ainda estejam no Neon), sem enviar o histórico inteiro para o navegador. O relatório diferencia as janelas de 10, 30, 50, 100, 200, 500 e **todo o histórico disponível**. O Radar usa até **300 concursos fora do treinamento**, após pelo menos **90 concursos de treinamento**. O backtesting específico pode usar até **500 concursos finais**; gerador histórico e Laboratório 2.0 também consultam o banco completo do servidor.

**Importante:** não significa que todos os sorteios históricos desde o concurso 1 foram importados; o painel mostra o primeiro, o último e as lacunas **dentro do intervalo disponível**. Se a conexão com Neon falhar, os indicadores identificam uma amostra limitada, sem inventar dados. Janelas, treinamentos e comparações são descritivos; não existe previsão comprovada de dezenas futuras. Não há novo esquema PostgreSQL nem migração nesta versão.

Para usar veja **[`docs/ANALISE_HISTORICO_COMPLETO_2_0_1.md`](docs/ANALISE_HISTORICO_COMPLETO_2_0_1.md)** e **[`ATUALIZAR_GITHUB.md`](ATUALIZAR_GITHUB.md)**.

**Testes desta entrega:** verificação sintática de 47 arquivos TS/TSX, tipagem do núcleo matemático e execução independente do núcleo para 1.266 e 956 concursos simulados, Radar em 300 rodadas e backtest em 500. **Ainda não foi possível executar `npm test`, `npm run lint` completo ou `npm run build` com Next.js real neste ambiente**, porque a instalação das dependências pelo registry falhou. Faça essas verificações antes do deploy e mantenha atenção às vulnerabilidades do npm audit da versão anterior.

---

# LottoMind AI 2.0 — Auditoria de apostas, bolões e acompanhamento científico

A atualização **2.0** adiciona o menu **Laboratório 2.0**, com simulação de valores de bolão, contagem exata dos resultados favoráveis de quadra+/quina+/Sena em até 500 apostas simples da Mega-Sena, registro de sugestões que não foram apostadas e verificação automática posterior. Também mostra as dezenas quentes/frias como estatísticas históricas — não como previsões.

**Atenção:** o aplicativo recalcula estatísticas ao consultar resultados, mas **não é um modelo de aprendizado de máquina que melhora a capacidade de previsão a cada sorteio**. A rotina Vercel só persiste resultados se `DATABASE_URL` e `CRON_SECRET` estiverem configurados, e a base histórica deve ser importada. O painel informa os concursos realmente disponíveis. Para detalhes, consulte [`docs/LOTTOMIND_2_0.md`](docs/LOTTOMIND_2_0.md).

---

# LottoMind AI 1.3 — Fortuna Edition + Radar Diário (mobile e conferência de prêmios)

Esta atualização inclui **uma identidade verde-esmeralda e dourada**, melhor leitura no celular, navegação inferior móvel, manifesto para adicionar o site à tela inicial, um novo menu **Conferir prêmios**, indicadores de resultados pós-sorteio e conferência automática dos conjuntos salvos cujo concurso associado já foi divulgado.

O **conferidor consulta o concurso específico**, calcula acertos e quantidades de prêmios por faixa (inclusive apostas múltiplas nas modalidades compatíveis), e apresenta valores em reais **somente quando o retorno de dados fornece rateios válidos**. Se a Caixa ou a fonte alternativa não estiver acessível, permite digitar o resultado manualmente para conferir os acertos, sem inventar valores pagos. O LottoMind AI não compra nem autentica bilhetes e não garante recebimento.

**No celular:** abra o link da Vercel pelo Chrome ou Safari; há menu lateral e barra inferior de atalhos. Também é possível usar “Adicionar à tela inicial” no navegador compatível. O site continua dependente de conexão para carregar resultados; o manifesto não representa aplicativo nativo nem garante funcionamento offline. Jogos salvos ficam no `localStorage` do navegador: não são sincronizados entre computador e telefone. Para salvar em vários aparelhos será necessária autenticação e um backend de usuários.

**Após cada concurso:** quando a fonte atualiza, o painel compara a repetição de dezenas e a distribuição par/ímpar com seus valores esperados sob sorteios aleatórios (particularmente útil para a Lotofácil). Não transforma esses padrões em aumento de chances. Jogos salvos como “apostados” serão destacados somente quando o número do concurso salvo corresponder ao resultado disponível. Confirme sempre o concurso impresso no bilhete.

Para implementação e testes veja [docs/CONFERENCIA_E_VISUAL_1_2.md](docs/CONFERENCIA_E_VISUAL_1_2.md). Para atualizar o GitHub, consulte [ATUALIZAR_GITHUB.md](ATUALIZAR_GITHUB.md).

---

> **Atualização 1.1 — Cobertura combinatória (27/10/2026):** melhorada a estratégia Máxima diversidade, com focos Sena/Quadra/Quina para Mega-Sena simples, auditoria de cobertura e testes (`tests/coverage.test.ts`). Veja [docs/COBERTURA_COMBINATORIA.md](docs/COBERTURA_COMBINATORIA.md). O build completo deve ser validado na Vercel; as probabilidades não indicam previsão de dezenas.

# LottoMind AI — Plataforma Inteligente de Análise Estatística de Loterias

**Projeto executável em Next.js 15 + TypeScript + Tailwind + Recharts + PostgreSQL/Prisma.** Interface escura responsiva; resultados obtidos da API pública da Caixa; oito loterias; análises descritivas; gerador condicionado a orçamento; Monte Carlo no navegador; backtesting walk-forward; histórico local de apostas.

> **Importante:** este repositório é um **MVP funcional com limitações explícitas**, e não um motor capaz de prever sorteios. Os modelos supervisionados de IA (Random Forest, Gradient Boosting etc.) e as garantias de fechamentos reduzidos não foram implementados e não são apresentados como prontos. A plataforma não vende apostas, não tem vínculo com a Caixa e não inventa dados históricos.

> **Atualização 26/10/2026 — deploy Vercel:** foi corrigida a sintaxe de `prisma/schema.prisma` que provocava `P1012` no `prisma generate`. Consulte `docs/CORRECAO_VERCEL.md` para atualizar o repositório existente. O build completo ainda depende de validação no ambiente conectado à Vercel.



## Novo na versão 1.3 — Radar Diário de Estratégias

Na barra lateral e no menu inferior do celular, abra **Radar diário**. A área consulta
`/api/advisor?lottery=megasena` (ou outra modalidade) e apresenta:

- Último concurso válido, data e procedência dos dados, com status online/cache.
- **Quentes e frias**: somente frequência retrospectiva nos últimos 30 concursos, com contagem
  observada e expectativa probabilística. Não são números mais/menos prováveis no próximo sorteio.
- **Backtesting walk-forward**: uma aposta simples por concurso e estratégia, criada
  exclusivamente com resultados anteriores ao sorteio avaliado, comparada à média teórica
  de acertos sob aleatoriedade. Inclui aleatório, equilibrado, frequência, atraso, Fibonacci
  e numerologia. Precisa de 31+ concursos e reserva 30 para histórico inicial.
- **Recomendação de cobertura:** máxima diversidade para vários jogos, com foco em evitar
  combinações duplicadas; não depende de padrão histórico e não garante prêmio.
- **Orçamento:** quantidade de apostas simples que cabe no valor, gasto, sobra e chance
  agregada exata somente nas modalidades em que ela pode ser calculada para combinações
  distintas (como Mega-Sena e Lotofácil).
- Botões para abrir o gerador com estratégia sugerida ou experimentar hipóteses
  históricas; nunca realiza apostas ou altera compras automaticamente.

O Radar é recalculado a partir dos últimos resultados disponíveis, inclusive após
a rotina `/api/sync` configurada na Vercel. A disponibilidade dos dados depende
da fonte externa e do banco PostgreSQL; cron não substitui a importação histórica.
Sem banco/histórico completo, testes podem aparecer indisponíveis em vez de criar números fictícios.

**Limitações científicas:** em sorteios independentes, o histórico não aumenta a probabilidade
de nenhuma dezena. Diferenças entre estratégias em backtests múltiplos podem surgir ao acaso.
O ranking não representa modelo preditivo validado; não há promessa de vantagem ou retorno.

Detalhes: [`docs/RADAR_DIARIO_1_3.md`](docs/RADAR_DIARIO_1_3.md).

## Atualização de implantação — 26/10/2026

Esta revisão corrige o formato do Prisma (`prisma/schema.prisma`), a tipagem da importação de histórico (`scripts/import-history.ts`) e o tipo explícito do retorno de sincronização (`app/api/sync/route.ts`). Para substituir os arquivos no repositório `sitemega`, siga `ATUALIZAR_GITHUB.md`. O ZIP atualizado contém os arquivos diretamente na raiz, sem subpasta extra.

**Validação adicional:** os 24 arquivos TS/TSX passaram na checagem de sintaxe, o núcleo e o importador passaram por checagem TypeScript rigorosa com declarações auxiliares de tipos, e 56 cenários de geração nas oito modalidades passaram em execução isolada. A verificação de tipagem completa com bibliotecas reais e o `next build` ainda não foram executados localmente, pois o registro npm ficou indisponível; a validação final do deploy permanece pendente.

## 1. Pré-requisitos

- Node.js 20.11 ou superior (recomendado Node.js 22 LTS), npm.
- Um banco PostgreSQL (Neon, Supabase, PostgreSQL próprio) para histórico persistente e cron. **Sem banco**, a interface, estatísticas dos concursos acessíveis, gerador, backtesting amostral e simulações ainda funcionam usando consulta direta à Caixa; o histórico completo não fica retido no servidor.
- Conexão de rede de seu servidor para `https://servicebus2.caixa.gov.br`.

## 2. Instalação local

```bash
npm install
cp .env.example .env
```

Edite `.env` com `DATABASE_URL` do PostgreSQL (caso disponível) e um `CRON_SECRET` aleatório de pelo menos 16 caracteres. Em Windows, crie `.env` copiando o arquivo `.env.example` pelo Explorador.

Com PostgreSQL configurado:

```bash
npx prisma generate
npm run db:migrate
npm run dev
```

Sem banco, deixe `DATABASE_URL` **removida ou vazia**, execute `npx prisma generate` e `npm run dev`. Acesse `http://localhost:3000`.

### Migrar banco pela primeira vez

Use `npm run db:migrate` para aplicar a migração SQL versionada em `prisma/migrations/`. `npm run db:dev` é destinado a alterações locais no schema, não ao deploy em produção.

## 3. Importar resultados históricos reais

A interface busca automaticamente até 30 concursos recentes por modalidade, além do concurso mais recente, quando a base persistida possui poucos registros. Para criar uma série histórica maior, utilize **no seu computador** com o banco já configurado:

```bash
npm run import:history -- --game=megasena --limit=500
npm run import:history -- --game=quina --limit=500
npm run import:history -- --limit=200
```

O último comando inclui as 8 modalidades, buscando os 200 concursos mais recentes de cada uma. Para séries completas, repita com `--limit=10000` e acompanhe logs e possíveis bloqueios da fonte; o processo é idempotente (`upsert`) e pode ser retomado. Importação de milhares de concursos deve ser feita em ambiente de longa duração, **não em uma Function da Vercel**. Cada retorno é validado e registrado com número do concurso, data, dezenas e fonte. Erros de consulta são contabilizados e nunca substituídos por números sintéticos.

## 4. Publicar no GitHub e na Vercel

1. Extraia este ZIP. Coloque o conteúdo da pasta `lotto-mind-ai/` na **raiz** de um novo repositório GitHub (se houver uma pasta extra no topo, configure o Root Directory na Vercel).
2. Crie um banco PostgreSQL no **Neon** ou **Supabase** e obtenha a URL de conexão PostgreSQL que o Prisma suporta, com SSL quando exigido.
3. Na Vercel, clique em **Add New → Project**, importe o repositório e mantenha o framework **Next.js** e o Build Command padrão `npm run build`.
4. Em **Settings → Environment Variables**, cadastre `DATABASE_URL`, `CRON_SECRET` e, opcionalmente, `CAIXA_API_BASE`. **Nunca publique `.env` ou senhas no GitHub**.
5. Aplique as migrações **antes de usar a sincronização** com `npm run db:migrate` de sua máquina (conectada ao banco de produção). Alternativamente, configure um passo controlado de migração em CI; não dependa de migrações automáticas em requisições de usuário.
6. Faça deploy. Confirme `https://SEU-SITE.vercel.app/api/health` e abra as oito modalidades. Valide disponibilidade real da Caixa nos logs de funções.
7. O arquivo `vercel.json` agenda `GET /api/sync` **uma vez por dia**, às **09:17 UTC**. A Vercel envia `Authorization: Bearer $CRON_SECRET`; confirme `CRON_SECRET` no projeto. A Function sincroniza último concurso e, quando necessário, alguns concursos recentes. Para um grande histórico inicial, use o comando CLI acima.

**Cron no plano Hobby:** a Vercel atualmente restringe cron a no máximo uma execução diária e não garante minuto exato. O agendamento fornecido respeita esse limite; confira [documentação oficial](https://vercel.com/docs/cron-jobs/usage-and-pricing).

## 5. Fonte dos dados e confiabilidade

- Origem: `https://servicebus2.caixa.gov.br/portaldeloterias/api/{modalidade}` (recente) e `.../{modalidade}/{concurso}` (histórico).
- Esse endpoint é utilizado pelo portal Caixa, mas **não constitui uma API pública formalmente documentada com SLA**; funcionamento em produção e permissões de acesso precisam ser verificados após deploy. Pode haver erros 403/429/500 e limitações regionais.
- O backend aplica validação, timeout, retry, cache HTTP pelo `fetch` do Next.js (revalidação em 15 minutos) e armazenamento PostgreSQL, se disponível.
- Na falha da Caixa, `GET /api/results` pode devolver o último resultado salvo com `status: "cached"`; na falta de fonte e cache, `status: "unavailable"` e `draws: []`.
- As apostas **não** são enviadas à Caixa e nunca são consideradas realizadas automaticamente.

## 6. APIs implementadas

| Rota | Método | Função |
|---|---|---|
| `/api/health` | GET | Disponibilidade HTTP do aplicativo |
| `/api/results?lottery=megasena&limit=200` | GET | Resultados reais mais recentes e histórico disponível |
| `/api/generate` | POST | Gera apostas e valida orçamento, restrições e estratégia |
| `/api/backtest` | POST | Backtesting walk-forward com comparação aleatória |
| `/api/sync` | GET/POST | Sincroniza dados; **exige** `Authorization: Bearer <CRON_SECRET>` e banco |

Corpo mínimo do gerador: `{"lottery":"megasena","strategy":"diversity","count":5,"pick":6,"budget":50,"required":[],"excluded":[],"extra":""}`.
Corpo do backtest: `{"lottery":"megasena","strategy":"frequency","count":50}`.

## 7. Funcionalidades efetivas

| Área | Disponibilidade |
|---|---|
| Oito modalidades com preços/regras de apostas simples e ampliadas de dezenas | Implementado; Super Sete apenas 1 dígito por coluna |
| Resultados da Caixa, validação, cache e migração de banco | Implementado; depende da disponibilidade da fonte e das variáveis de ambiente |
| Frequências, desvio padronizado, atrasos, pares, paridade e heatmap | Implementado para concursos consultados; frequência do Super Sete agregada |
| Gerador aleatório, equilibrado, frequências, atrasos, diversificação, Fibonacci, numerologia | Implementado; sem afirmação de previsão |
| Fechamento matemático | **Somente fechamento completo** de grupos pequenos, com garantia estritamente condicional |
| Orçamento/custos e cálculo combinatório | Implementado com valores de referência conferidos em 2026 (não dinâmicos) |
| Simulação 10 mil / 100 mil / 1 milhão | Implementado no Web Worker, com comparação matemática de referência |
| Backtesting temporal | Implementado; exige concursos disponíveis, sem data leakage, comparativo com um jogo aleatório por concurso |
| Salvar jogos, marcar compra, CSV, impressão/PDF do navegador | Implementado em `localStorage`; PDF via **Imprimir → Salvar como PDF** |
| Autenticação, sincronização de jogos por conta, equipes Timemania validadas | **Não implementado** |
| Machine learning treinado e validado, Random Forest ou rede neural | **Não implementado** (não se vende estimativa falsa como IA) |
| Cobertura de fechamento reduzido e análise de significância corrigida | **Não implementado** |

## 8. Testes

```bash
npm run lint   # checagem rigorosa de tipos TypeScript
npm test       # Vitest: matemática, validação de dados, geração, API e walk-forward
npm run build  # verificação de build de produção
```

**Limitação da entrega:** o ambiente em que esta versão foi preparada não conseguiu acessar o registro npm; portanto, `npm install`, `npm test` e `npm run build` **não puderam ser executados com dependências instaladas**. Foram executados um type-check isolado dos módulos matemáticos e testes de execução Node do motor compilado; veja `docs/PLANO_TESTES.md` para os resultados efetivamente observados. Execute os três comandos acima após `npm install` antes de publicar; falhas encontradas no seu ambiente devem ser corrigidas, não presumidas como aprovadas.

## 9. Alertas éticos e financeiros

Jogue apenas se for maior de 18 anos. Defina um orçamento de entretenimento sem comprometer necessidades. A frequência, atraso e numerologia não mudam a distribuição teórica de um sorteio independente. A diversificação pode evitar jogos repetidos e ampliar a cobertura combinatória, mas **não cria números individuais mais prováveis**.

Consulte `docs/MANUAL.md`, `docs/ARQUITETURA.md`, `docs/PLANO_TESTES.md` e `docs/LIMITACOES.md`.

## Consulta com fallback quando a Caixa retorna HTTP 403

A API interna pública da Caixa pode bloquear chamadas de servidores Vercel (por exemplo HTTP 403). A consulta implementada em `lib/caixa.ts` tenta, **nesta ordem**:

1. `servicebus2.caixa.gov.br` — fonte primária, payload oficial.
2. `loteriascaixa-api.herokuapp.com` — API comunitária de resultados públicos, com seu próprio histórico e atualizações.
3. Para o último concurso da Mega-Sena, se ambas falharem: `resultadomega.com.br/api/ultimo.json`. Para os resultados históricos da Mega-Sena, o endpoint compacto `/api/concursos.json` reduz chamadas externas.

O sistema valida modalidade, concurso, data e dezenas antes de apresentar os resultados. A procedência é exibida no dashboard. **Fontes alternativas não são oficiais, podem estar atrasadas ou indisponíveis e não dispensam conferência com a Caixa.** No histórico compacto da Mega-Sena, o prêmio por faixa é desconhecido; não se inventam valores. A fonte de resultados oficial é pública, mas não possui documentação de estabilidade nem SLA.

A publicação não requer variáveis adicionais para tentar o fallback. A persistência histórica e o cron continuam exigindo `DATABASE_URL` e `CRON_SECRET`. A compatibilidade do segundo sorteio da Dupla Sena depende de o provedor alternativo enviar explicitamente as duas dezenas sorteadas; sem elas, a resposta é rejeitada.
