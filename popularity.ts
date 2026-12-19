/** Sinais exploratórios de preferência. Sem calibração em apostas brasileiras.
 * O último concurso só é ponderado se solicitado explicitamente pelo chamador.
 * Wang et al. (2016) encontram efeitos em direções opostas entre grupos. */
export type PopularityFlags = { score: number; reasons: string[] };
export type PopularityContext = { lastDraw?: number[]; publicTickets?: number[][] };

function longestRun(s: number[]): number {
  let best = 1,
    cur = 1;
  for (let i = 1; i < s.length; i++) {
    cur = s[i] === s[i - 1] + 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
  }
  return best;
}
function longestAP(s: number[]): number {
  let best = 2;
  for (let i = 0; i < s.length; i++)
    for (let j = i + 1; j < s.length; j++) {
      const d = s[j] - s[i];
      if (d === 0) continue;
      let len = 2,
        next = s[j] + d;
      while (s.includes(next)) {
        len++;
        next += d;
      }
      best = Math.max(best, len);
    }
  return best;
}

/** Escore ≥ 2 = combinação com padrão assinalado (heurística). */
export function popularity(numbers: readonly number[], ctx: PopularityContext = {}): PopularityFlags {
  const s = [...numbers].sort((a, b) => a - b);
  const reasons: string[] = [];
  let score = 0;
  const add = (pts: number, why: string) => {
    score += pts;
    reasons.push(why);
  };
  const low = s.filter((n) => n <= 31).length;
  if (low === 6) add(3, 'todas ≤ 31 (datas)');
  else if (low === 5) add(1, '5 dezenas ≤ 31 (datas)');
  const run = longestRun(s);
  if (run >= 4) add(4, `sequência de ${run}`);
  else if (run === 3) add(2, 'sequência de 3');
  const ap = longestAP(s);
  if (ap >= 5) add(4, `progressão de ${ap} termos`);
  else if (ap === 4) add(2, 'progressão de 4 termos');
  const m5 = s.filter((n) => n % 5 === 0).length;
  if (m5 >= 4) add(2, `${m5} múltiplos de 5`);
  else if (m5 === 3) add(1, '3 múltiplos de 5');
  const digit = Math.max(...Array.from({ length: 10 }, (_, d) => s.filter((n) => n % 10 === d).length));
  if (digit >= 4) add(3, `${digit} na mesma coluna do volante`);
  else if (digit === 3) add(1, '3 na mesma coluna do volante');
  const row = Math.max(
    ...Array.from({ length: 6 }, (_, r) => s.filter((n) => Math.ceil(n / 10) - 1 === r).length),
  );
  if (row >= 4) add(2, `${row} na mesma linha do volante`);
  const even = s.filter((n) => n % 2 === 0).length;
  if (even === 0 || even === 6) add(1, even ? 'todas pares' : 'todas ímpares');
  if (ctx.lastDraw?.length) {
    const k = s.filter((n) => ctx.lastDraw!.includes(n)).length;
    if (k >= 3) add(4, `${k} do último sorteio`);
    else if (k === 2) add(2, '2 do último sorteio');
  }
  for (const t of ctx.publicTickets ?? []) {
    const k = s.filter((n) => t.includes(n)).length;
    if (k >= 4) {
      add(3, 'parecida com sugestão pública');
      break;
    }
  }
  return { score, reasons };
}
export const POPULAR_THRESHOLD = 2;
