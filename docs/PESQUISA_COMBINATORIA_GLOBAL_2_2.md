# LottoMind AI 2.2 — Pesquisa internacional de cobertura combinatória

## Objetivo e limites

O objetivo é **aumentar a chance de pelo menos uma quadra ou quina no CONJUNTO de apostas**, fixando a quantidade de bilhetes e o orçamento. Isso é um problema de desenho combinatório / otimização de carteira, **não de prever o próximo sorteio**. Todos os sextetos têm a mesma probabilidade de Sena num sorteio justo. A aplicação NÃO afirma que estatísticas de sorteios anteriores predizem dezenas futuras.

Este módulo aproveita métodos publicados e estudados em diferentes países, sem atribuir características matemáticas a qualquer nacionalidade ou pessoa.

## Métodos estudados

1. **Lotto designs / covering designs**: otimização de blocos para cobrir subconjuntos sem pagar por todas as combinações. Uma garantia de fechamento requer prova formal, que esta implementação NÃO alega fornecer.
2. **Busca local e simulated annealing**: substituições iterativas, aceitação eventual de movimentos piores e reinícios controlados para reduzir a dependência de mínimos locais.
3. **Controle de sobreposição de pares, trios e quartetos**: penalização incremental de interseções. Distribuir grupos pode reduzir a duplicação de eventos premiáveis.
4. **Amostragem aleatória uniforme como controle**: conjunto do mesmo tamanho e custo. O resultado não é selecionado em função de concursos passados.
5. **Auditoria exata pós-geração**: a função `analyzeMegaPortfolio` enumera os resultados premiáveis para cada aposta e calcula a união dos sorteios favoráveis com bitmaps, sem somar eventos dependentes como se fossem independentes.

## Implementação

- Código: `lib/global-coverage-optimizer.ts` (busca local multi-start com recozimento simulado e semente reproduzível).
- Integração: `lib/mega-pool.ts`, `components/MegaViradaPool.tsx`.
- Novas estratégias: `globalQuadra` e `globalQuina`, além de `random`, `quadra`, `quina` e `sena` já existentes.
- Compatível com 200 bilhetes simples e planejamento de volantes de sete dezenas; volantes equivalentes duplicados são rejeitados.
- Cada carteira é avaliada por `lib/v2-coverage.ts`: Sena, quina ou melhor, quadra ou melhor.
- O comparador mostra a diferença em **pontos percentuais** em relação à referência aleatória específica, não promete melhoria em execuções futuras.
- A pontuação interna do algoritmo é uma **heurística substituta**, não uma probabilidade. A probabilidade apresentada é a auditoria combinatória exata.
- Complexidade: número de iterações e reinícios limitados por solicitação. A aplicação não realiza compras.

## Exemplo reproduzível, 10 pessoas, R$120 cada, 200 apostas simples

Os resultados são de simulações determinísticas com **cinco sementes diferentes**. Cada linha é uma carteira nova; as probabilidades de quadra+ são matematicamente exatas para aquela carteira.

| Semente | Aleatório | Quadra 2.1 | Pesquisa Quadra 2.2 | Pesquisa Quina 2.2 |
|---|---:|---:|---:|---:|
| 2026 | 8,36559% | 8,54171% | 8,59485% | 8,58201% |
| 27 | 8,36043% | 8,51947% | 8,59471% | 8,58000% |
| 301 | 8,31786% | 8,52615% | 8,59243% | 8,58059% |
| 410 | 8,32308% | 8,54018% | 8,59256% | 8,58144% |
| 777 | 8,32548% | 8,53662% | 8,59253% | 8,58228% |
| **Média** | **8,33849%** | **8,53282%** | **8,59342%** | **8,58127%** |

Nessas cinco execuções o modo Pesquisa Quadra ficou em média **0,06060 ponto percentual** acima do modo Quadra da v2.1. São resultados de um conjunto pequeno de sementes e NÃO demonstram garantia universal de superioridade. A probabilidade de Sena em cada carteira de 200 jogos distintos é sempre **200 / 50.063.860 ≈ 0,00039949%**, qualquer que seja a distribuição.

**Atenção à leitura:** uma taxa de 8,59% de quadra+ implica cerca de 91,41% de probabilidade de **não** conseguir quadra ou mais em um sorteio com esse conjunto. O gasto continua R$1.200 e pode ser integralmente perdido.

Os valores para a modalidade `official7` devem ser comparados contra outros volantes `official7`, respeitando a equivalência de combinações e as cotas oficiais; não usar o resultado de 200 simples como se fosse de 196 combinações do modo oficial.

## Como auditar

```powershell
npm.cmd install
npm.cmd run lint
npm.cmd test -- tests/global-coverage-optimizer.test.ts tests/mega-pool.test.ts tests/v2-coverage.test.ts
npm.cmd run build
npm.cmd run audit:combinatorial
```

A instalação do npm / compilação completa Next.js **não foi executada** no ambiente de preparação do pacote, devido à indisponibilidade de instalação das dependências. A verificação local incluiu compilação isolada de TypeScript do núcleo, testes diretos com Node, cinco seeds e modo de sete dezenas; tudo documentado em `docs/VALIDACAO_V2_2.md`.

## Fontes e estudo de metodologias

- Caixa, Mega-Sena (regras, valores e odds): https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
- *From Coverage to Pairwise-Overlap: Lottery Number Selection under Budget Constraints*: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=4756280
- *A note on a symmetrical set covering problem: The lottery problem*: https://www.sciencedirect.com/science/article/pii/S037722170700183X
- Covering Repository (coleção de projetos de cobertura combinatória): https://coveringrepository.com/
- *Constructing Covering Designs by Simulated Annealing*: https://www.tcs.hut.fi/Publications/info/bibdb.HUT-TCS-B10.shtml

Os trabalhos foram utilizados para justificar **a escolha dos métodos**, não para afirmar que este pacote reproduz todas as suas demonstrações, construções ótimas ou garantias de cobertura.
