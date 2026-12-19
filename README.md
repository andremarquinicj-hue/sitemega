# LottoMind AI 3.3.0

Next.js 15, TypeScript, Prisma 6 e PostgreSQL. Revisão de 17/12/2026. Base pública 2aebb2f6cae807a839c499372058586f8c7771f8 com os 12 arquivos do pacote incremental 3.2 aplicados antes desta revisão.

Na tela inicial, abra **Bolão da Virada**. A configuração sugerida usa 15 cotas familiares de R$ 150. Use **Gerar 375 jogos simples** para criar uma carteira e **Conferir os 375 jogos** para visualizá-la. Para reproduzir, conserve a semente, a versão e a opção de filtro. Uma execução nova com semente em branco gera outra carteira. A função CSV exporta os números. Cole o CSV inteiro no simulador para conferir a união de eventos. A aplicação não registra apostas.

## Cobertura

- Com 375 jogos distintos, a Sena cobre exatamente 375 de 50.063.860 resultados, a quina ou prêmio maior cobre 121.875 e a quadra ou prêmio maior cobre 7.946.755 no desenho desta versão. Não há previsão de dezenas. Os dois primeiros números são máximos. O terceiro é um resultado alcançado, sem prova de ótimo.
- A média exata para 375 jogos simples uniformes sem reposição é 15,06234588% de quadra+. O painel de candidatas também mostra a pequena amostra efetivamente gerada. Cada carteira é avaliada exatamente.
- Apostas simples só admitem até 8 cotas oficiais por bolão. Para 15 cotas oficiais em todos os recibos, uma alternativa é fazer 53 apostas de 7 dezenas em seis bolões, com 10, 10, 10, 10, 10 e 3 jogos. R$ 2.226 sem tarifa e sobra de R$ 24. Confira a [tabela da CAIXA](https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx).
- O filtro de padrões está desativado por padrão. É experimental. A interface não possui dados individuais de escolha dos apostadores. No desenho de 375 jogos, o filtro apenas troca os rótulos das dezenas em todos os jogos ao mesmo tempo, preservando a cobertura.
- Use a área **LottoMind 3.3** para estes certificados. Os demais laboratórios e simuladores anteriores têm outros métodos e limites. Os documentos 3.0 e versões anteriores são registros históricos.

## Desenvolvimento e testes

Use Node.js 22 LTS ou 24 e npm. No diretório que contém package.json, execute

```bash
npm ci
npx prisma generate
npm run lint
npm test -- --maxWorkers=2
npm run audit:375
npm run build
npm run dev
```

Para o site e o banco, leia [ATUALIZAR_GITHUB.md](ATUALIZAR_GITHUB.md). A análise offline não exige credenciais. A referência matemática e a origem dos dados estão em [docs/REVISAO_3_3.md](docs/REVISAO_3_3.md).

Apenas para maiores de 18 anos. Gasto total e risco de perda devem ser avaliados antes de jogar.
