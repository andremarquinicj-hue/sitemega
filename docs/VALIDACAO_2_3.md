# Validação da versão 2.3 (27/11/2026)

## Realizado no ambiente de preparação

- 56 fontes `.ts` e `.tsx` foram analisadas sintaticamente sem erros; arquivos de declaração `.d.ts` foram excluídos dessa checagem.
- Módulos matemáticos (`portfolio-science`, `mega-pool`, `v2-coverage`, `global-coverage-optimizer`, `v2-generator`) compilados com `tsc --strict` sem erros.
- Execução real isolada de `comparePoolStrategies` para carteiras com **1, 5, 8, 10, 11 e 200** apostas simples.
- 1 a 10 apostas: cobertura de quadra+/quina+ igual ao limite analítico `n × P(um bilhete premiado)`. Números distintos `6n`, sem repetir dezenas entre apostas.
- 200 apostas: 6 carteiras válidas e distintas avaliadas, melhor método de quadra desta execução 8,594848659%, controle aleatório 8,365587472%; mesma probabilidade de Sena de `200/50063860` para todas.
- Modo 7 dezenas: 28 volantes = 196 sextetos distintos, sem certificado de ótimo universal indevido.
- Preservação de `prisma/schema.prisma`, migrações e importador do histórico da versão 2.2.

## Não realizado

- A instalação completa das dependências do projeto Next.js não foi concluída neste ambiente. Portanto, `npm test`, `npm run lint` completo, `npm run build` e o deploy real na Vercel precisam ser confirmados externamente.
- Acesso autenticado ao Neon do usuário: nenhuma consulta ou gravação foi realizada no banco real nesta auditoria.
- Não há validação de vantagem de previsão futura. Os testes comprovam relações matemáticas de cobertura e funcionamento do código isolado, não taxa de acerto futura.

## Comandos para concluir no computador do usuário

```powershell
npm.cmd install
npm.cmd run lint
npm.cmd test
npm.cmd run audit:science
npm.cmd run build
```

Não publique caso um desses comandos falhe; corrija primeiro os erros. Rode `npm.cmd audit --omit=dev` para conferir vulnerabilidades das dependências do projeto.
