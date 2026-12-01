# LottoMind AI 3.0 — Scientific Optimization Engine

**Relatório técnico e científico · 29/11/2026 · motor `3.0.0`**

> Resumo honesto: a Mega-Sena se comporta como sorteio uniforme e independente em todos os testes realizados, e nenhum modelo preditivo superou o acaso fora da amostra. Para um número fixo de apostas, a chance de Sena é fixa: N / 50.063.860. O que a matemática permite otimizar é a **organização** dos bilhetes. Ela aumenta a chance de pelo menos um prêmio (quadra ou quina) e elimina a redundância. A 3.0 calcula tudo isso de forma exata e emite **certificados de ótimo** quando eles existem.

---

## 1. Diagnóstico do LottoMind 2.3 (o que existe de fato)

Os 89 testes originais foram executados com as dependências reais (`npm install`, Vitest 3.2.7): **86 passaram e 3 falharam**. As três falhas eram de testes desatualizados ou de ponto flutuante. Nenhuma era erro matemático do produto.

| Funcionalidade declarada | Situação verificada no código |
|---|---|
| Quentes/frias, frequências, atrasos | Implementado (`lib/math.ts`, `lib/advisor.ts`), apenas descritivo |
| Histórico no PostgreSQL/Neon | Implementado com paginação (até 10.000 por modalidade) |
| Estratégias de geração, Máxima Diversidade | Implementado. Heurístico, sem prova de ótimo acima de 10 jogos |
| Otimização combinatória quadra/quina | Implementado (recozimento sobre pares/trios/quartetos) |
| Probabilidade exata de carteiras | Implementado e **correto**: bitmap da união, até 500 apostas, conferido aqui por força bruta |
| Radar, backtesting walk-forward | Implementado. Usa só dados anteriores, mas compara só a média de acertos |
| Monte Carlo | Implementado no Web Worker |
| Bolão, conferência, jogos salvos | Implementado (localStorage, sem sincronização entre aparelhos) |
| Certificação de ótimo | Só para ≤ 10 jogos disjuntos |
| Testes de aleatoriedade formais, correção múltipla | **Não existiam** |
| Laboratório com validação/teste separados | **Não existia** |
| Distribuição do nº de bilhetes premiados / P(≥2 prêmios) | **Não existia** |

## 2. Problemas encontrados

| # | Gravidade | Problema | Correção |
|---|---|---|---|
| 1 | Alta | **Cobertura do histórico mascarada**: `missingWithinRange` só conta lacunas entre o primeiro e o último concurso salvos. Se o Neon tiver só os concursos 1.825–3.090 (por exemplo, os 1.266 dos seus prints), o painel mostra “0 lacunas” | Novo `missingFromContest1` / `coverageFromContest1Pct`, e auditoria 3.0 desde o concurso 1 |
| 2 | Média | `seeded(0)` (xorshift32) é ponto fixo: semente 0 ⇒ o PRNG retorna sempre 0 e o gerador produz jogos degenerados. A semente pode vir do usuário pela API | Mapeada para constante não nula; 3.0 usa mulberry32 |
| 3 | Média | Regras de bolão desatualizadas na 2.3 (7 dezenas: “2–50 cotas, mínimo R$ 8”) | Atualizado: 2–100 cotas, cota mínima R$ 7, bolão mínimo R$ 18, até 10 apostas por recibo |
| 4 | Média | Certificados de ótimo ausentes para 11–94 jogos, embora existam (ver §4) | Packing algébrico de 94 blocos + certificado exato |
| 5 | Baixa | `expected===126.6` falhava: `1266*0.1 = 126.60000000000001` | Cálculo como `obs*6/60` |
| 6 | Baixa | 2 testes desatualizados (backtest exige 90 de treino; 1 participante simples é permitido) | Testes corrigidos, intenção documentada |
| 7 | Info | `tsc`/`next build` só falham sem `prisma generate` (motor Prisma bloqueado neste ambiente). Na Vercel o `build` gera o cliente | Sem alteração; build validado com o cliente Prisma desativado só na cópia de verificação |
| 8 | Info | As rotas pesadas (`/api/v3/*`) são públicas e consomem CPU (até ~15 s) | Limites de tamanho via zod. **Pendente:** rate limit (Upstash/Vercel Firewall) |
| 9 | Info | Sem credenciais no código. `.env` está no `.gitignore`. `/api/sync` exige `Bearer CRON_SECRET` | OK |

O schema do banco **não foi alterado**. Nenhuma migração é necessária.

## 3. Pesquisa: o que funciona e o que não funciona na Mega-Sena

| Método | Fundamento | Aplicabilidade real | Custo | Vantagem comprovada sobre aleatório de mesmo custo |
|---|---|---|---|---|
| Covering designs / lottery wheels | Cobrir todo t-subconjunto (Schönheim 1964; La Jolla Covering Repository) | **Garantia** de quadra exige ≥ ⌈50.063.860/21.790⌉ = **2.298 apostas** (≥ R$ 13.788). De quina, ≥ 154.043. Inviável no orçamento | — | Só condicional (“se as 6 sorteadas estiverem no grupo”) |
| Packings / block designs | Interseção ≤ 1 ⇒ eventos de quadra disjuntos (Johnson 1962; Colbourn & Dinitz 2007) | **Sim**: atinge o limite de Boole | Construção O(1) | **Sim, provada**: ótimo absoluto até 94 jogos |
| ILP / CP-SAT | Modelo exato da união (50 M variáveis) ou de pares | Exato é inviável. A versão por pares equivale ao nosso objetivo | Alto | A versão por pares é o mesmo objetivo do recozimento, que já fica a ≤ 1% do mínimo provado desse termo em 200 jogos |
| Simulated annealing | Kirkpatrick et al. 1983; Nurmela & Östergård 1993 (coverings) | Sim, com objetivo incremental exato O(N) | ~2 s / 200 jogos | Sim (+3,29% relativo em 200 jogos) |
| Algoritmo genético / tabu / beam / B&B / hill climbing | Glover 1989 etc. | Possível | Maior | Sem ganho mensurável sobre SA neste objetivo (o mínimo teórico do termo de 2ª ordem já é atingido em 200) |
| Monte Carlo / redução de variância | — | **Desnecessário**: a enumeração exata cabe em < 1 s | — | Usado só como teste independente |
| Entropia / teoria da informação | Sorteio uniforme: log₂ C(60,6) ≈ 25,58 bits | Não há redundância a explorar se H0 vale | — | Não |
| Bayesiano (Dirichlet) | Posterior das frequências | Testado no laboratório | Baixo | **Não** (Brier pior que o uniforme) |
| Testes de aleatoriedade | χ², hipergeométrica, geométrica, homogeneidade, Holm 1979; NIST SP 800-22 (inspiração) | Sim | Baixo | Nenhum desvio (ver §6) |
| Redes neurais / Transformers | Aprendem estrutura existente | **Não justificável**: nenhum sinal detectável a aprender; risco alto de overfitting | Alto | Não implementado de propósito |

**Fato central (provado no código e nos testes):** para N apostas simples distintas, P(Sena) = N/50.063.860 para *qualquer* escolha. A otimização mexe apenas em quadra+/quina+ e na distribuição de prêmios múltiplos. O número esperado de prêmios, E[nº de prêmios] = N × 21.790/50.063.860, também não depende da organização. Organizar troca “vários prêmios no mesmo sorteio” por “pelo menos um prêmio”.

## 4. Matemática do motor 3.0

* **Avaliador exato** (`lib/v3/exact-evaluator.ts`): para cada combinação simples equivalente, enumera os 21.790 resultados com ≥ 4 acertos e codifica `rank × 4 + faixa` (rank colexicográfico em [0, 50.063.860)). Depois ordena e agrupa por resultado. Dá P(quadra+), P(quina+), P(Sena), P(≥ 2 prêmios) e a **distribuição completa do número de bilhetes premiados**, sem somar eventos sobrepostos. Leva 0,8 s para 200 apostas. Conferido com **força bruta sobre os 50.063.860 resultados** e com Monte Carlo independente.
* **Sobreposição de pares (fórmula fechada)**: dois sextetos com k dezenas em comum premiam juntos em O₄(k) = 0, 0, 36, 504, 2.394, 8.010 resultados (k = 0…5) para quadra+ e O₅(k) = 0, 0, 0, 0, 4, 60 para quina+.
* **Certificados**: quadra+ atinge o limite de Boole ⇔ toda interseção ≤ 1. Quina+ ⇔ toda interseção ≤ 3. Quando a união iguala N × 21.790 (ou N × 325), nenhuma carteira de N apostas pode superá-la.
* **Packing de 94 blocos** (`lib/v3/designs.ts`): desenho transversal TD(6,9) sobre GF(9) (81 blocos), 12 blocos de “5 do grupo + 1 extra” e 1 bloco com as 6 dezenas extras. Interseção par a par ≤ 1, verificada exatamente. Limite superior teórico: 110 (Johnson).
* **Otimizador** (`lib/v3/optimizer.ts`): parte do design permutado pela semente (permutações preservam todas as probabilidades) e aplica recozimento simulado com variação O(N) por movimento sobre a soma de O(k) entre pares (2º termo de Bonferroni). Aceita apostas de 6 a 10 dezenas e universo restrito.
* **Limite por contagem para 200 jogos**: 200 × 15 pares de dezenas = 3.000 incidências em 1.770 pares possíveis ⇒ pelo menos **1.230** pares de apostas com 2 dezenas em comum. A carteira 3.0 atinge 1.230–1.241, ou seja, o mínimo teórico desse termo. Isso **não** é prova formal de ótimo global (termos de ordem ≥ 3), e o sistema diz isso explicitamente.

## 5. Resultados (todas as probabilidades exatas)

Reproduza com `npm run experiments:v3 -- historico.json`. Sementes: aleatório 11–20, algoritmos 101–103. A coluna “±” mostra só a variação entre sementes, porque as probabilidades em si são exatas. Certificado *a/b* = quantas das b sementes atingiram o ótimo provado.

## Carteiras de apostas simples (motor 3.0.0)

| Método | Apostas | P(Quadra+) | ± (sementes) | P(Quina+) | P(Sena) | Tempo médio | Ganho vs aleatório | Certif. quadra+ / quina+ |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Aleatório uniforme | 1 | 0,0435% | 0,0000% | 0,00065% | 1 em 50.063.860 | 8 ms | +0,0000 p.p. (0,00%) | 10/10 / 10/10 |
| v2.3 Máxima diversidade | 1 | 0,0435% | 0,0000% | 0,00065% | 1 em 50.063.860 | 4 ms | -0,0000 p.p. (-0,00%) | 3/3 / 3/3 |
| v2.3 Recozimento (global) | 1 | 0,0435% | 0,0000% | 0,00065% | 1 em 50.063.860 | 11 ms | -0,0000 p.p. (-0,00%) | 3/3 / 3/3 |
| v3.0 Design + recozimento | 1 | 0,0435% | 0,0000% | 0,00065% | 1 em 50.063.860 | 4 ms | -0,0000 p.p. (-0,00%) | 3/3 / 3/3 |
| Aleatório uniforme | 5 | 0,2170% | 0,0015% | 0,00325% | 1 em 10.012.772 | 20 ms | +0,0000 p.p. (0,00%) | 3/10 / 9/10 |
| v2.3 Máxima diversidade | 5 | 0,2176% | 0,0000% | 0,00325% | 1 em 10.012.772 | 20 ms | +0,0006 p.p. (0,30%) | 3/3 / 3/3 |
| v2.3 Recozimento (global) | 5 | 0,2176% | 0,0000% | 0,00325% | 1 em 10.012.772 | 32 ms | +0,0006 p.p. (0,30%) | 3/3 / 3/3 |
| v3.0 Design + recozimento | 5 | 0,2176% | 0,0000% | 0,00325% | 1 em 10.012.772 | 19 ms | +0,0006 p.p. (0,30%) | 3/3 / 3/3 |
| Aleatório uniforme | 8 | 0,3474% | 0,0015% | 0,00519% | 1 em 6.257.983 | 31 ms | +0,0000 p.p. (0,00%) | 2/10 / 9/10 |
| v2.3 Máxima diversidade | 8 | 0,3482% | 0,0000% | 0,00519% | 1 em 6.257.983 | 33 ms | +0,0008 p.p. (0,23%) | 3/3 / 3/3 |
| v2.3 Recozimento (global) | 8 | 0,3482% | 0,0000% | 0,00519% | 1 em 6.257.983 | 42 ms | +0,0008 p.p. (0,23%) | 3/3 / 3/3 |
| v3.0 Design + recozimento | 8 | 0,3482% | 0,0000% | 0,00519% | 1 em 6.257.983 | 33 ms | +0,0008 p.p. (0,23%) | 3/3 / 3/3 |
| Aleatório uniforme | 10 | 0,4341% | 0,0015% | 0,00649% | 1 em 5.006.386 | 47 ms | +0,0000 p.p. (0,00%) | 0/10 / 9/10 |
| v2.3 Máxima diversidade | 10 | 0,4352% | 0,0000% | 0,00649% | 1 em 5.006.386 | 46 ms | +0,0011 p.p. (0,26%) | 3/3 / 3/3 |
| v2.3 Recozimento (global) | 10 | 0,4352% | 0,0000% | 0,00649% | 1 em 5.006.386 | 43 ms | +0,0011 p.p. (0,26%) | 3/3 / 3/3 |
| v3.0 Design + recozimento | 10 | 0,4352% | 0,0000% | 0,00649% | 1 em 5.006.386 | 45 ms | +0,0011 p.p. (0,26%) | 3/3 / 3/3 |
| Aleatório uniforme | 20 | 0,8666% | 0,0020% | 0,01298% | 1 em 2.503.193 | 76 ms | +0,0000 p.p. (0,00%) | 0/10 / 8/10 |
| v2.3 Máxima diversidade | 20 | 0,8704% | 0,0001% | 0,01298% | 1 em 2.503.193 | 85 ms | +0,0038 p.p. (0,44%) | 1/3 / 3/3 |
| v2.3 Recozimento (global) | 20 | 0,8705% | 0,0000% | 0,01298% | 1 em 2.503.193 | 80 ms | +0,0039 p.p. (0,45%) | 3/3 / 3/3 |
| v3.0 Design + recozimento | 20 | 0,8705% | 0,0000% | 0,01298% | 1 em 2.503.193 | 78 ms | +0,0039 p.p. (0,45%) | 3/3 / 3/3 |
| Aleatório uniforme | 50 | 2,1529% | 0,0037% | 0,03245% | 1 em 1.001.277 | 206 ms | +0,0000 p.p. (0,00%) | 0/10 / 4/10 |
| v2.3 Máxima diversidade | 50 | 2,1727% | 0,0006% | 0,03246% | 1 em 1.001.277 | 199 ms | +0,0198 p.p. (0,92%) | 0/3 / 3/3 |
| v2.3 Recozimento (global) | 50 | 2,1743% | 0,0003% | 0,03246% | 1 em 1.001.277 | 223 ms | +0,0214 p.p. (0,99%) | 0/3 / 3/3 |
| v3.0 Design + recozimento | 50 | 2,1762% | 0,0000% | 0,03246% | 1 em 1.001.277 | 189 ms | +0,0233 p.p. (1,08%) | 3/3 / 3/3 |
| Aleatório uniforme | 100 | 4,2608% | 0,0079% | 0,06490% | 1 em 500.639 | 429 ms | +0,0000 p.p. (0,00%) | 0/10 / 0/10 |
| v2.3 Máxima diversidade | 100 | 4,3266% | 0,0020% | 0,06492% | 1 em 500.639 | 406 ms | +0,0658 p.p. (1,55%) | 0/3 / 3/3 |
| v2.3 Recozimento (global) | 100 | 4,3352% | 0,0002% | 0,06492% | 1 em 500.639 | 478 ms | +0,0744 p.p. (1,75%) | 0/3 / 3/3 |
| v3.0 Design + recozimento | 100 | 4,3487% | 0,0003% | 0,06492% | 1 em 500.639 | 870 ms | +0,0880 p.p. (2,06%) | 0/3 / 3/3 |
| Aleatório uniforme | 200 | 8,3414% | 0,0206% | 0,12976% | 1 em 250.319 | 879 ms | +0,0000 p.p. (0,00%) | 0/10 / 0/10 |
| v2.3 Máxima diversidade | 200 | 8,5403% | 0,0090% | 0,12983% | 1 em 250.319 | 804 ms | +0,1988 p.p. (2,38%) | 0/3 / 2/3 |
| v2.3 Recozimento (global) | 200 | 8,5921% | 0,0017% | 0,12983% | 1 em 250.319 | 855 ms | +0,2507 p.p. (3,01%) | 0/3 / 3/3 |
| v3.0 Design + recozimento | 200 | 8,6156% | 0,0002% | 0,12983% | 1 em 250.319 | 2157 ms | +0,2742 p.p. (3,29%) | 0/3 / 3/3 |

## Bolão R$ 1.200 — formatos otimizados (v3.0, semente 2026)

| Formato | Custo | Combinações | P(≥1 prêmio) | P(Quina+) | P(Sena) | P(≥2 prêmios) | E[nº de prêmios] |
|---|---:|---:|---:|---:|---:|---:|---:|
| 200 × 6 dezenas | R$ 1200 | 200 | 8,6157% | 0,12983% | 1 em 250.319 | 0,0891% | 0,08705 |
| 28 × 7 dezenas | R$ 1176 | 196 | 2,7601% | 0,06264% | 1 em 255.428 | 2,7601% | 0,08531 |
| 7 × 8 dezenas | R$ 1176 | 196 | 1,3389% | 0,04111% | 1 em 255.428 | 1,3389% | 0,08531 |
| 2 × 9 dezenas | R$ 1008 | 168 | 0,6678% | 0,02601% | 1 em 297.999 | 0,6678% | 0,07312 |

## Histórico: 2365 concursos (#1–#2365, último 2021-04-24); faltando desde #1: 0

| Teste | Estatística | p | p (Holm) | Observado | Esperado |
|---|---:|---:|---:|---|---|
| Uniformidade das 60 dezenas (χ² ajustado) | 72.06 (gl 59) | 0.1183 | 0.9464 | mín 193, máx 270 | 236.5 por dezena |
| Dezena mais desviante (z máximo, Bonferroni ×60) | 2.98 | 0.1720 | 1.0000 | dezena 26: 193 vezes | 236.5 ± 14.6 |
| Quantidade de pares por concurso | 8.43 (gl 6) | 0.2083 | 1.0000 | 29/215/557/736/567/234/27 | 28/202/563/779/563/202/28 |
| Soma das seis dezenas (10 faixas exatas) | 4.28 (gl 9) | 0.8920 | 1.0000 | média 183.00 | média 183,00 |
| Concursos sem dezenas consecutivas | 0.06 | 0.9489 | 1.0000 | 1371 (58.0%) | 1369 (57.9%) |
| Dezenas repetidas do concurso anterior | 6.68 (gl 3) | 0.0828 | 0.7452 | 1219/932/194/17 | 1220/896/224/23 |
| Intervalo entre aparições de cada dezena (geométrica) | 33.09 (gl 30) | 0.3186 | 1.0000 | 14130 intervalos, média 9.96 | média 10,00 (aprox., truncado) |
| Mudança estatística ao longo do tempo (4 eras) | 176.61 (gl 177) | 0.4941 | 1.0000 | 4 eras de ~591 concursos | χ² ≈ 177 |
| Coocorrência de pares (1.770 pares) | 1797.65 (gl 1769) | 0.3120 | 1.0000 | máx 34 vezes | 20.0 por par |

Nenhum dos 9 testes rejeita a hipótese de sorteio uniforme e independente (α=5%, Holm). Não há evidência estatística de comportamento não uniforme a explorar.

| Modelo (validação 301–1332) | Acertos/jogo | z vs 0,6 | Ganho Brier vs uniforme | p Holm |
|---|---:|---:|---:|---:|
| Aleatório uniforme (referência) | 0.5930 | -0.32 | -5.43e-15 | 1.000 |
| Quentes — histórico completo | 0.5785 | -0.98 | -6.61e-3 | 1.000 |
| Quentes — últimos 30 | 0.6105 | 0.48 | -1.27e-1 | 1.000 |
| Quentes — últimos 100 | 0.6405 | 1.85 | -4.50e-2 | 0.578 |
| Frias — histórico completo | 0.5891 | -0.50 | -1.44e-1 | 1.000 |
| Mais atrasadas | 0.5688 | -1.43 | -4.79e-1 | 1.000 |
| Média móvel exponencial (λ=0,97) | 0.6376 | 1.72 | -7.74e-2 | 0.686 |
| Repetir dezenas do último concurso | 0.5891 | -0.50 | -1.22e+0 | 1.000 |
| Bayesiano Dirichlet-multinomial (α=50) | 0.5833 | -0.76 | -2.01e-3 | 1.000 |

Teste (1333–2365), modelo escolhido na validação: Quentes — últimos 100 — 0.6128 acertos/jogo, z = 0.58, p = 0.280.

**Nenhum modelo apresentou vantagem preditiva estatisticamente robusta: na validação nenhum supera o acaso após Holm, e o melhor da validação não se confirmou no teste fora da amostra.**


**Leitura dos resultados**

* **1–10 jogos:** a 2.3 já era ótima, e a 3.0 **certifica** isso sem inventar melhoria. Dez jogos com as 60 dezenas sem repetição são ótimos para quadra+, quina+ e Sena *simultaneamente*. Qualquer carteira com interseções ≤ 1 é exatamente equivalente em todas as métricas.
* **20–94 jogos:** a 3.0 atinge o limite de Boole em 100% das sementes. Em 50 jogos, a 2.3 não chegava ao ótimo.
* **100–200 jogos:** o ótimo absoluto é impossível, porque as sobreposições são inevitáveis. A 3.0 é a melhor versão medida: +0,274 p.p. sobre o aleatório e +0,024 p.p. sobre a melhor configuração da 2.3 em 200 jogos.
* **Bolão:** com o mesmo dinheiro, 200 apostas simples dão **3,1× mais chance de algum prêmio** que 28 apostas de 7 dezenas. A chance de Sena é praticamente igual (196 vs 200 combinações). Apostas múltiplas só aumentam a chance de vários prêmios ao mesmo tempo.

## 6. Bolão familiar da Mega da Virada (10 × R$ 120 = R$ 1.200)

Regras conferidas em 29/11/2026 (confirme na lotérica): aposta simples R$ 6. Bolão Caixa com 2–100 cotas, cota mínima R$ 7, bolão mínimo R$ 18, até 10 apostas por recibo, todas com a mesma quantidade de dezenas. Tarifa de até 35% em cotas de bolões montados pela lotérica. Apostas até **22h de 31/12/2026**; sorteio em **01/01/2027 às 11h**.

| Formato | Situação | Observação |
|---|---|---|
| 200 apostas simples, grupo próprio | Permitido, sem tarifa | Maior cobertura (8,6157%). Sem cotas oficiais: formalize a divisão por escrito e compartilhe os bilhetes antes do sorteio |
| 200 simples em Bolão Caixa com 10 cotas | **Inválido** | Recibo de 10 simples = R$ 60 ⇒ R$ 6 por cota < R$ 7. Cabem até 8 cotas por recibo |
| 28 apostas de 7 dezenas em Bolão Caixa | Válido (R$ 42 por cota em cada recibo) | Comprovante oficial para cada um, mas 2,76% de chance de algum prêmio |

A escolha entre segurança jurídica (cotas oficiais) e cobertura é de vocês. O sistema mostra os dois números exatos.

## 7. Laboratório de previsão (histórico real 1–2.365, até 24/04/2021)

O conjunto público usado aqui (github.com/neliobnjr/megasena, `dadosmega.csv`, licença MIT; o único histórico acessível deste ambiente) tinha 2.773 linhas: **398 linhas duplicadas**, 12 com texto extra e 1 concurso (1.754) com datas divergentes entre as duplicatas. A auditoria 3.0 detecta e trata exatamente esses casos. Os testes e o protocolo aparecem nas tabelas acima. O caso “Quentes — últimos 100” ilustra bem o overfitting: z = 1,85 na validação e z = 0,58 no teste. Todos os modelos tiveram escore de Brier **pior** que o uniforme. **Conclusão: nenhuma vantagem preditiva.** O endpoint `/api/v3/science` repete tudo sobre o histórico completo do seu Neon.

## 8. Arquitetura dos novos módulos

```
lib/v3/combinatorics.ts   constantes exatas, rank colex, O₄/O₅, PRNG mulberry32
lib/v3/exact-evaluator.ts união exata, distribuição de prêmios, certificados
lib/v3/designs.ts         TD(6,9) sobre GF(9) + packing de 94 blocos
lib/v3/optimizer.ts       design + recozimento incremental (6–10 dezenas, universo restrito)
lib/v3/engine.ts          candidatas → avaliação exata → Pareto → seleção explicada
lib/v3/pool-planner.ts    regras de bolão 2026, recibos e validade de cotas
lib/v3/randomness.ts      auditoria do histórico + 9 testes com Holm
lib/v3/prediction-lab.ts  walk-forward: aquecimento → validação → teste
lib/v3/stats-math.ts      χ², normal, Holm, Wilson
app/api/v3/{optimize,evaluate,pool,science}/route.ts
components/ScientificEngine.tsx  menu “LottoMind 3.0” (desktop e celular)
tests/v3-engine.test.ts, tests/v3-science.test.ts (33 testes novos)
scripts/v3-experiments.ts
```

Limites na Vercel: até 1.000 combinações simples por requisição (≈ 87 MB de memória e ≤ 15 s). Todas as rotas usam `maxDuration = 60`. Resultados reproduzíveis por semente, com versão do algoritmo em todas as respostas.

## 9. O que ainda precisa ser validado por você

1. `npm run build` na Vercel (aqui o binário do Prisma foi bloqueado pela rede; o build passou com o cliente desativado na cópia de verificação).
2. `/api/v3/science` no Neon real: veja quantos concursos faltam desde o #1 e rode `npm run import:history -- --game=megasena --from=1 --to=<último>`.
3. Teste visual no iPhone e no Android (a interface usa as mesmas classes responsivas da 2.3, mas não foi aberta num celular neste ambiente).
4. Rate limit das rotas `/api/v3/*` antes de divulgar o site.

## Referências

* Bate, J. A.; van Rees, G. H. J. (1998). *Lotto designs*. J. Combin. Math. Combin. Comput. 28.
* Colbourn, C. J.; Dinitz, J. H. (eds.) (2007). *Handbook of Combinatorial Designs*, 2ª ed. CRC Press (MOLS/TD; packings).
* Gordon, D. M. *La Jolla Covering Repository*, https://ljcr.dmgordon.org/
* Johnson, S. M. (1962). A new upper bound for error-correcting codes. *IRE Trans. Inform. Theory* 8.
* Schönheim, J. (1964). On coverings. *Pacific J. Math.* 14.
* Kirkpatrick, S.; Gelatt, C.; Vecchi, M. (1983). Optimization by simulated annealing. *Science* 220.
* Nurmela, K.; Östergård, P. (1993). Upper bounds for covering designs by simulated annealing. *Congressus Numerantium* 96.
* Glover, F. (1989). Tabu search, Part I. *ORSA J. Computing* 1.
* Hunter, D. (1976). An upper bound for the probability of a union. *J. Appl. Probab.* 13 (desigualdades de Bonferroni).
* Holm, S. (1979). A simple sequentially rejective multiple test procedure. *Scand. J. Statist.* 6.
* Brier, G. (1950). Verification of forecasts expressed in terms of probability. *Monthly Weather Review* 78; Gneiting, T.; Raftery, A. (2007). Strictly proper scoring rules. *JASA* 102.
* Bergmeir, C.; Benítez, J. (2012). On the use of cross-validation for time series predictor evaluation. *Information Sciences* 191.
* Rukhin, A. et al. (2010). NIST SP 800-22 rev. 1a — testes estatísticos de aleatoriedade.
* Perron, L.; Didier, F. Google OR-Tools CP-SAT (avaliado, não adotado).
* Regras de preço e bolão 2026 e datas da Mega da Virada: matérias de 03/11/2026 que reproduzem os comunicados da CAIXA (Gazeta SP, Diário do Pará, A Crítica) e guias de bolão 2026. Confirmar no portal Loterias CAIXA.

*Jogue com responsabilidade: apenas maiores de 18 anos, com dinheiro destinado a lazer. O LottoMind não compra nem registra apostas.*

---

## 10. Versão 3.1 — página inicial, atualização rápida e sincronização

**Por que o site demorava a atualizar depois do sorteio.** Havia quatro atrasos somados: o cron da Vercel roda 1×/dia (limite do plano Hobby), o cache das fontes durava 10 min, a CDN guardava `/api/results` por 5 min (+10 min de reaproveitamento) e o navegador só verificava a cada 20 min. Com o calendário vigente desde 19/07/2026 (Mega-Sena ter/qui 21h e **domingo 11h**), um resultado de domingo podia esperar até o cron da madrugada seguinte.

**O que mudou:**
- `lib/draw-window.ts` calcula quando o próximo sorteio já ocorreu (usa a `dataProximoConcurso` da fonte e, na falta dela, o calendário da Mega-Sena).
- Nessa janela, o servidor consulta as fontes **sem cache** e a CDN guarda a resposta por só 20 s.
- O navegador faz uma verificação leve (1 concurso) a cada 1 min nas 3 primeiras horas e a cada 5 min até 24 h. Só recarrega a página quando aparece concurso novo. A página mostra um aviso “Sorteio realizado — buscando o resultado”.
- `.github/workflows/sync-sorteios.yml` chama `/api/sync` a cada 10 min nas janelas de sorteio, gravando no Neon mesmo sem ninguém com o site aberto. Alternativas: cron-job.org (1–5 min) ou Vercel Pro.
- Limite que nenhum código resolve: a própria fonte (CAIXA ou espelhos) precisa ter publicado o resultado.

**Sugestão do concurso.** Não mostramos “números com maior chance”, porque essa informação não existe: cada dezena tem 10% em todo sorteio, e o laboratório confirmou isso no histórico. A página sugere 1 jogo, ou 10 jogos sem nenhum par de dezenas repetido. Esses 10 dão a maior chance possível de pelo menos uma quadra com 10 apostas (0,4352%, certificado). A sugestão é reprodutível pela semente do concurso. As “mais sorteadas” e “atrasadas” aparecem como curiosidade, com o aviso de que não preveem nada.

**Sincronização de “Meus jogos”.** É feita por código secreto de 100 bits, sem login. O servidor guarda só SHA-256(código). A mesclagem é comutativa: união por id, a edição mais recente vence e as exclusões prevalecem. A tabela nova `SavedSync` vem com migração aditiva (`prisma/migrations/202611290001_saved_sync`).

**Testado aqui:** 130 testes; build de produção; página inicial e “Meus jogos” renderizadas em Chrome (390 px e 1440 px) com uma API de resultados simulada no formato da CAIXA. **Não testado aqui:** a sincronização com o Neon real (sem banco neste ambiente) e o workflow do GitHub (precisa dos secrets do seu repositório).
