/** Lê linhas simples, o CSV do app e o CSV com seis colunas separadas. */
export function parseBets(text: string) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const indexed = /^jogo;(dezenas|d1;d2;d3;d4;d5;d6)$/i.test(lines[0] ?? '');
  if (indexed) lines.shift();
  return lines.map((l, i) => {
    if (indexed) {
      const sep = l.indexOf(';');
      if (sep < 1 || Number(l.slice(0, sep)) !== i + 1)
        throw Error('CSV com linha ausente ou fora de ordem.');
      l = l.slice(sep + 1);
    }
    if (!/^\d{1,2}(?:[\s,;.-]+\d{1,2})+$/.test(l)) throw Error('Formato inválido no jogo ' + (i + 1));
    return l.split(/[\s,;.-]+/).map(Number);
  });
}
