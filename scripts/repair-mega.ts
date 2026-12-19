import { db, readDbHistory } from '../lib/db';
import { compareArchive } from '../lib/v3/history-repair';

async function main() {
  const client = db();
  if (!client) throw Error('Configure DATABASE_URL no ambiente local.');
  const inspect = async () => compareArchive(await readDbHistory('megasena'));
  const { missing, conflicts } = await inspect();
  console.log({ intervalo: [1, 3099], faltam: missing.length, conflitos: conflicts });
  if (conflicts.length) throw Error('Nenhuma gravação. Verifique os conflitos com a CAIXA.');
  if (!process.argv.includes('--apply')) {
    console.log('Somente leitura. Use --apply para inserir dados históricos ausentes.');
    return;
  }
  if (missing.length) {
    const results = await client.$transaction(
      Array.from({ length: Math.ceil(missing.length / 250) }, (_, i) =>
        client.draw.createMany({
          skipDuplicates: true,
          data: missing.slice(i * 250, i * 250 + 250).map((d) => ({
            id: 'megasena-' + d.contest,
            lottery: 'megasena',
            contest: d.contest,
            numbers: d.numbers,
            date: new Date(d.date + 'T12:00:00Z'),
            payouts: [],
            source: 'Arquivo de 17/12/2026 · Resultado Mega + Loterias API · sem rateios',
          })),
        }),
      ),
    );
    console.log(
      'Inseridos',
      results.reduce((s, x) => s + x.count, 0),
    );
  }
  const after = await inspect();
  if (after.missing.length || after.conflicts.length) throw Error('Ainda há divergências após a importação.');
  console.log('Conferidos 3.099 registros de data e dezenas.');
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db()?.$disconnect());
