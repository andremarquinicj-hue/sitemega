# Registro de validação — LottoMind AI 2.2

Data da preparação: 28/11/2026 (Brasil).

## Evidências concluídas

- Compilação TypeScript estrita e isolada dos seis módulos do núcleo:
  `tsc --module commonjs --target ES2022 --lib es2022,dom --moduleResolution node --esModuleInterop --skipLibCheck --strict ...`
  **Aprovada**: `rules.ts`, `math.ts`, `v2-generator.ts`, `v2-coverage.ts`, `global-coverage-optimizer.ts`, `mega-pool.ts`.
- Teste direto com Node: geração e auditoria exata de 200 combinações de seis dezenas, sem duplicatas.
- Comparador das seis estratégias: **aprovado**, 6,7 s em ambiente local na semente 2026 (sem carregamento de dados do banco).
- Comparador `official7` com 28 volantes / 196 sextetos equivalentes, **aprovado**, todos distintos, seis estratégias, 6,4 s em ambiente local.
- Teste de determinismo: mesma semente e mesmas apostas iniciais retornam os mesmos jogos e diagnóstico. **Aprovado**.
- Testes matemáticos de oportunidade: a chance de Sena foi **196/50.063.860** em todos os modos oficiais de 7 dezenas e **200/50.063.860** em todos os conjuntos de 200 jogos simples.
- Teste empírico de cinco sementes: ver tabela de comparação em `PESQUISA_COMBINATORIA_GLOBAL_2_2.md`.

## Pendências

- Não houve conexão real com seu Neon neste ambiente; a integração com histórico continua sendo a existente na v2.1.
- Não foi possível completar `npm install` por indisponibilidade de acesso às dependências; assim, **`vitest`, `tsc --noEmit` do projeto completo e `next build` precisam ser executados** antes de considerar o deploy validado.
- O horário e os regulamentos da Mega da Virada devem sempre ser checados na Caixa antes de registrar as apostas.
- O código implementa heurísticas multi-start e não um solucionador global exato de otimização da carteira inteira; não há promessa de máximo teórico.
