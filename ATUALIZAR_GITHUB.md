# Atualização LottoMind AI 2.3 — Modo Automático Científico

**Para quem já publicou a versão 2.2**, use o ZIP `LottoMind_AI_2_3_Somente_Atualizacao.zip`.

1. Extraia o ZIP da atualização em uma pasta temporária.
2. Abra o repositório `sitemega` no GitHub.
3. Substitua os arquivos alterados preservando a localização exata das pastas (`lib`, `components`, `app/api/bolao`, `tests`, `docs`).
4. Confirme o commit na branch usada pela Vercel.
5. Na Vercel, confirme que o build terminou. Se houver erro, não apague o Neon nem as migrações: verifique a primeira linha de erro do build.
6. Abra Mega-Sena → Laboratório 2.0 → Laboratório científico; escolha **10 jogos semanais** ou **Bolão familiar**; gere as carteiras, confira as probabilidades e exporte CSV.

As senhas do Neon, o `.env` e o `CRON_SECRET` **não foram incluídos** no ZIP. Não é necessário reimportar históricos ou recriar tabelas.

> O modo Automático seleciona a maior cobertura *entre os conjuntos comparados*, não escolhe dezenas mais prováveis. Até 10 jogos simples sem sobreposição, a cobertura de quadra+/quina+ tem certificado de máximo teórico. As chances de Sena com o mesmo número de combinações distintas são iguais.

Ver `docs/RELATORIO_CIENTIFICO_2_3.md` para explicação matemática e testes.
