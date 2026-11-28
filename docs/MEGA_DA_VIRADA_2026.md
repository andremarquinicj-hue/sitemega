# LottoMind AI 2.1 — Comparador de Bolão da Mega da Virada 2026

## Fonte e calendário

A CAIXA anunciou concurso especial **3100**, com apostas até **31/12/2026, 22h (Brasília)** e sorteio em **01/01/2027, 11h**. A aposta simples de seis dezenas custa **R$ 6**. Fonte oficial (consultada em novembro/2026): https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2026/11-NOVEMBRO/Premio-da-Mega-da-Virada-2026-deve-ultrapassar-R-1-bilhao.aspx

Bolão oficial: 2 a 100 cotas, até 10 apostas de mesma quantidade de dezenas por recibo; cotas organizadas diretamente pelo apostador podem não sofrer tarifa de serviço, conforme a CAIXA. A tabela de bolões da CAIXA informa, especificamente para apostas de **7 dezenas**, 2–50 cotas, cota mínima de **R$ 8**, apostas de **R$ 42**. Fonte: https://loterias.caixa.gov.br/Paginas/mega-sena.aspx

## Exemplo de bolão para dez familiares

- **10 participantes** × **R$ 120** = **R$ 1.200**.
- **Modo simples6 / acordo familiar:** 200 apostas simples distintas a R$ 6 = R$ 1.200; sem reserva para taxas. O software NÃO afirma que dez pessoas poderão receber dez cotas oficiais em cada recibo de apostas simples: com 10 jogos por recibo (R$60), a cota sairia por R$6, abaixo do mínimo oficial de R$7. É necessário organizar acordo de participação e guarda dos bilhetes; este modo não confere proteção jurídica equivalente ao bolão oficial.
- **Modo official7 / cotas da CAIXA:** 28 apostas de 7 dezenas a R$42 = R$1.176, 196 combinações equivalentes de seis dezenas, saldo R$24. Divide-se em três recibos de até 10 apostas: 10, 10 e 8 apostas, com dez cotas por recibo. Cada cota paga R$42, R$42 e R$33,60, respectivamente; **R$117,60** por pessoa, com sobra de **R$2,40** por pessoa. Todos os participantes precisam receber as cotas de cada recibo. Confirmar os procedimentos na lotérica antes da compra.

### Probabilidades

- Para `n` sextetos diferentes, P(sena) = `n / C(60,6)`, onde `C(60,6) = 50.063.860`. Portanto, 200 sextetos têm P(sena) = 200/50.063.860 ≈ **0,00039949%**, ou **1 em 250.319**; 196 sextetos ≈ **1 em 255.429**.
- A probabilidade conjunta de pelo menos uma quadra (4+), ou pelo menos uma quina (5+), não pode ser obtida simplesmente multiplicando probabilidades individuais, pois resultados premiados podem se sobrepor entre apostas. `analyzeMegaPortfolio()` calcula a **união EXATA** dos resultados favoráveis enumerando sextetos possíveis que teriam >=4 ou >=5 acertos; até 500 jogos simples equivalentes. Uma mesma combinação sorteada só conta uma vez para o evento “pelo menos um prêmio”.
- O gerador de 7 dezenas expande cada volante em sete sextetos distintos para auditar a cobertura. Isso inclui corretamente multiplicidades de premiação, mas o painel compara EVENTOS “ao menos um prêmio”; não calcula lucro nem prêmio líquido.
- `random`, `quadra`, `quina` e `sena` são métodos para **escolher conjuntos de apostas** de igual custo; nenhum sugere que determinado número terá chance maior de ser sorteado. O conjunto que for melhor em quadra não tem vantagem de Sena se o número de sextetos for o mesmo.
- A tabela com até 500 concursos do Neon usa **bilhetes gerados agora** e confere quantas vezes teriam vencido no passado. É análise retrospectiva descritiva, **não** backtest walk-forward com previsão avaliada fora da amostra e não demonstra capacidade de previsão.

## Como usar no site

1. Na página **Gerar**, clique em **Abrir otimizador de bolão**, ou entre em **Lab 2.0** com modalidade Mega-Sena.
2. Escolha participantes, contribuição individual e modo de registro (`simple6` ou `official7`).
3. Selecione **Gerar 4 conjuntos e comparar probabilidades exatas**.
4. Compare quadra+, quina+, Sena e, se o Neon estiver disponível, o retrospecto dos 500 concursos anteriores.
5. Escolha um conjunto. Faça **Download dos jogos em CSV** e confirme os números no comprovante oficial comprado na CAIXA.
6. Se optar por cota oficial, adquira todos os recibos conforme as regras da CAIXA, entregando aos cotistas os comprovantes de participação. O app não compra nem valida apostas.

## Limitações e jogo responsável

- Gerar 200 jogos **não garante** quadra, quina ou Sena, nem garante rentabilidade positiva.
- Por padrão, a simulação usa um teto de 500 combinações equivalentes por conjunto. Não se deve gastar mais apenas porque uma simulação retrospectiva mostra acertos.
- Não há garantia de que simulação e formulário físico coincidam: conferir manualmente os números, valor, data e cotas na CAIXA.
- O app guarda uma simulação no armazenamento local do navegador, não substituindo comprovantes oficiais nem a documentação do acordo familiar.
- A data, preço e regulamento podem ser alterados pela CAIXA; consultar novamente antes da compra.

## Testes

`npm.cmd install`

`npm.cmd test`

`npm.cmd run lint`

`npm.cmd run build`

Teste matemático independente executado localmente com compilação TypeScript de `lib/math.ts`, `lib/rules.ts`, `lib/v2-coverage.ts`, `lib/v2-generator.ts` e `lib/mega-pool.ts` e com oito verificações de regras, probabilidades e geração; o build completo Next.js requer as dependências instaladas.
