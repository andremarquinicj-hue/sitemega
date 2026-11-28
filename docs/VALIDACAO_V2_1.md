# Evidências da versão 2.1

Verificações realizadas no ambiente local em 27/11/2026:

1. **Compilação TypeScript isolada do núcleo matemático:** `tsc --module commonjs --target ES2022 --skipLibCheck --strict` em `lib/math.ts`, `lib/rules.ts`, `lib/v2-coverage.ts`, `lib/v2-generator.ts`, `lib/mega-pool.ts`, `lib/prizes.ts` — passou sem erros.
2. **Verificação de sintaxe TypeScript/TSX:** analisador TypeScript em `components/MegaViradaPool.tsx`, `components/LabV2.tsx`, `components/Dashboard.tsx`, `app/api/bolao/route.ts`, `lib/mega-pool.ts` e testes novos — sem erros de parsing.
3. **Testes de cálculo executados por Node.js com asserts:**
   - 10 × R$120 = R$1.200, 200 apostas simples, 0 sobra.
   - Modo bolão oficial: 28 volantes de 7 números = 196 sextetos únicos = R$1.176, R$24 de saldo.
   - Recibos de 10, 10, 8 apostas com dez cotas: R$42, R$42 e R$33,60 por cota; cada cota acima do mínimo de R$8.
   - Expansão dos 28 volantes de 7 dezenas em 196 sextetos sem repetição.
   - Comparação de quatro estratégias de 200 jogos simples e de 28 volantes de 7 dezenas. Quadra+ e quina+ calculadas exatamente por enumeração de uniões; P(sena) idêntica em todos os conjuntos de mesmo formato.
   - Conferência pelo motor existente de prêmios para 200 jogos simples e 28 apostas de 7 dezenas.
   - Validação de valores inválidos (quantidade de cotistas e contribuição).
4. **Exemplo com semente 100** (não tem valor preditivo):

   | Formato / foco | P(quadra+) | P(quina+) | P(sena) |
   |---|---:|---:|---:|
   | 200 simples, uniforme | 8,32476% | 0,12975% | 0,00039949% |
   | 200 simples, quadra | 8,53405% | 0,12983% | 0,00039949% |
   | 200 simples, quina | 8,51077% | 0,12983% | 0,00039949% |
   | 200 simples, Sena/diversidade | 8,37302% | 0,12979% | 0,00039949% |
   | 196 equivalentes (28 ×7), quadra | 2,75668% | 0,06264% | 0,00039150% |

   Os percentuais variam conforme a composição dos jogos. A chance da Sena depende unicamente da quantidade de sextetos distintos.

5. **Validações não executadas neste ambiente:** não foi possível instalar as dependências npm a partir do registro (falha DNS `EAI_AGAIN`), portanto não foram executados `vitest run`, `next build` nem deploy Vercel. É necessário executar esses passos após enviar os arquivos ao GitHub e conferir os logs.

Limites: sem avaliação real do endpoint contra Neon do usuário. `readDb('megasena',500)` está implementado; a resposta dessa conexão só poderá ser validada após deploy.
