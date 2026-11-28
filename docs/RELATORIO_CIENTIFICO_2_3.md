# LottoMind AI 2.3 — Modo Automático Científico

## Resultado e limite matemático

Este upgrade aprimora o processo de **escolha de um conjunto de apostas** (o problema de cobertura), e NÃO a previsibilidade dos próximos seis números. Para Mega-Sena, todos os 50.063.860 sextetos têm a mesma probabilidade de Sena quando o sorteio é equilibrado.

A distinção é indispensável: melhorar a probabilidade de **pelo menos uma quadra** distribuindo 200 bilhetes de modo eficiente é possível. Melhorar a probabilidade da **Sena** sem ampliar o número de sextetos distintos não é.

### Certificado matemático para até 10 jogos

Para uma aposta de seis dezenas:

- `P(4 ou mais acertos) = (C(6,4)*C(54,2)+C(6,5)*C(54,1)+1)/C(60,6) = 21790/50063860`.
- `P(5 ou mais acertos) = (C(6,5)*C(54,1)+1)/C(60,6) = 325/50063860`.
- `P(6 acertos) = 1/50063860`.

Para `n ≤ 10` bilhetes de seis dezenas disjuntos, as faixas `4+` de dois bilhetes não podem acontecer simultaneamente: seriam necessárias oito dezenas de acerto distintas em apenas seis sorteadas. Logo, `P(ao menos uma quadra+) = n*21790/50063860`. Esse valor é também um limite superior universal (a probabilidade da união não ultrapassa a soma das probabilidades individuais). Por isso, a carteira é ótima para a **chance de ao menos uma quadra/quina** com o mesmo número de apostas simples. Esse certificado NÃO implica maior chance de Sena por bilhete ou benefício de jogar em vez de não jogar.

Uma organização que usa cada dezena no máximo uma vez até dez jogos atinge o limite superior tanto de quadra+ quanto de quina+. Os modos de busca local são desnecessários para esse objetivo quando o número de jogos é 1–10.

### Para 11 a 500 apostas

O servidor compara seis métodos já implementados no módulo 2.2 e escolhe, para o objetivo indicado, o conjunto de maior **probabilidade conjunta calculada por enumeração exata**. Não declara ótimo global quando não há prova. O comparador considera a **mesma quantidade de sextetos únicos** e os mesmos custos, evitando comparações injustas. O resultado pode variar conforme a semente.

### Novidades técnicas da versão 2.3

1. **Dois perfis de uso:** `10 jogos semanais — R$60`, `Bolão familiar — 10×R$120`.
2. **Uma pessoa pode simular apostas próprias** (1 participante); bolão oficial exige pelo menos 2 participantes.
3. **Objetivo configurável:** quadra ou melhor, quina ou melhor, Sena.
4. **Parecer científico no painel:** chance calculada, método recomendado, limite analítico e certificado para até 10 jogos.
5. **Salvar sugestão por concurso real (opcional)**, sem marcar automaticamente como compra e sem assumir que qualquer jogo foi efetivamente registrado.
6. **Mesmo banco Neon:** sem novas variáveis ou migrações.

### Testes reproduzíveis

- `npm.cmd test -- tests/portfolio-science.test.ts`
- `npm.cmd test -- tests/mega-pool.test.ts tests/global-coverage-optimizer.test.ts`
- `npm.cmd run lint`
- `npm.cmd run build`

As dependências completas de Next.js não estavam disponíveis no ambiente de desenvolvimento. Os testes matemáticos isolados e a tipagem do núcleo foram executados em Node.js/TypeScript; `npm test` e o build integral precisam ser confirmados na Vercel.

### O que este upgrade não faz

Não utiliza redes neurais treinadas que não foram validadas, não prevê dezenas, não aumenta o valor esperado dos jogos, não comprova sorteios manipulados, não compra bilhetes e não autentica cotas. O histórico do Neon serve para estatísticas, análise temporal e diagnóstico retrospectivo; **não altera a probabilidade matemática de qualquer sexteto individual**.

## Referências internacionais e regras

- CAIXA, Mega-Sena: https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
- Covering Repository, cobertura combinatória: https://coveringrepository.com/default.aspx
- *Combining Genetic Algorithms and Simulated Annealing for Constructing Lotto Designs*: https://combinatorialpress.com/jcmcc-articles/volume-045/combining-genetic-algorithms-and-simulated-annealing-for-constructing-lotto-designs/
- *Heuristic algorithm for solving the integer programming of the lottery problem*: https://www.sciencedirect.com/science/article/pii/S1026309812000909

Essas publicações fundamentam o estudo de algoritmos de cobertura e busca heurística; **não demonstram previsão da próxima Mega-Sena**.
