/**
 * Construções algébricas de "pair packings" para a Mega-Sena.
 *
 * Um conjunto de sextetos em que quaisquer dois compartilham no máximo UMA
 * dezena atinge exatamente o limite de Boole para quadra+ (nenhum sorteio
 * dá quadra em dois bilhetes ao mesmo tempo). O maior conjunto possível em
 * 60 dezenas tem no máximo 110 blocos (limite de Johnson:
 * ⌊60/6·⌊59/5⌋⌋ = 110). Na versão 3.2 construíamos 94 blocos de forma determinística:
 *
 *  1. Desenho transversal TD(6,9) sobre GF(9): 6 grupos de 9 dezenas
 *     (54 dezenas), 81 blocos B(a,b) = {(g, a + b·m_g)}; duas retas de
 *     coeficientes distintos cruzam no máximo em um grupo ⇒ interseção ≤ 1.
 *  2. Em cada grupo, dois blocos com 5 dezenas do grupo (S1 e S2, que se
 *     cruzam em exatamente 1 dezena e juntos cobrem as 9) + 1 dezena extra
 *     (55–60), distintas entre S1 e S2: +12. Cada bloco transversal tem uma
 *     só dezena por grupo, logo cruza esses blocos em ≤ 1 dezena.
 *  3. As 6 dezenas extras (55–60) formam ainda um bloco próprio: +1.
 *  Total: 94 sextetos (limite superior teórico: 110).
 *
 * Referências: Colbourn & Dinitz, Handbook of Combinatorial Designs (2ª ed.),
 * cap. III.3 (MOLS/TD) e VI.40 (packings); Johnson (1962), limite de packing.
 */

// GF(9) = GF(3)[i]/(i²+1); elemento u + v·i codificado como 3u+v.
function gfAdd(x: number, y: number): number {
  const u = (Math.floor(x / 3) + Math.floor(y / 3)) % 3,
    v = ((x % 3) + (y % 3)) % 3;
  return 3 * u + v;
}
function gfMul(x: number, y: number): number {
  const a = Math.floor(x / 3),
    b = x % 3,
    c = Math.floor(y / 3),
    d = y % 3;
  const u = (((a * c - b * d) % 3) + 3) % 3,
    v = (a * d + b * c) % 3;
  return 3 * u + v;
}

/** 81 blocos do TD(6,9). Dezena do ponto (g, x) = 9g + x + 1 (1..54). */
export function transversalDesign69(): number[][] {
  const slopes = [0, 1, 2, 3, 4, 5]; // seis elementos distintos de GF(9)
  const blocks: number[][] = [];
  for (let a = 0; a < 9; a++)
    for (let b = 0; b < 9; b++) {
      const block = slopes.map((m, g) => 9 * g + gfAdd(a, gfMul(b, m)) + 1);
      blocks.push(block.sort((x, y) => x - y));
    }
  return blocks;
}

let cached: number[][] | null = null;
/** Packing de 94 sextetos com interseção par a par ≤ 1 (determinístico). */

export function legacyPacking94(): number[][] {
  if (cached) return cached.map((b) => b.slice());
  const blocks = transversalDesign69();
  const extra = [55, 56, 57, 58, 59, 60];
  for (let g = 0; g < 6; g++) {
    const base = 9 * g + 1;
    blocks.push([base, base + 1, base + 2, base + 3, base + 4, extra[g]].sort((a, b) => a - b));
    blocks.push([base + 4, base + 5, base + 6, base + 7, base + 8, extra[(g + 1) % 6]].sort((a, b) => a - b));
  }
  blocks.push(extra.slice());
  cached = blocks;
  return blocks.map((b) => b.slice());
}

/** Aplica uma permutação das 60 dezenas (preserva todas as interseções e probabilidades). */
export function relabel(blocks: number[][], permutation: number[]): number[][] {
  return blocks.map((b) => b.map((n) => permutation[n - 1]).sort((x, y) => x - y));
}

/** Duas órbitas sobre Z55. As 25 distâncias não orientadas dos dois
 * blocos-base são distintas. No segundo, os resíduos mod 5 são distintos,
 * assim cada ponto 56..60 encontra cada ponto finito uma única vez. */
export const PAIR_PACKING_SIZE = 110;
export function pairPacking(): number[][] {
  const blocks: number[][] = [];
  for (let t = 0; t < 55; t++) {
    const shift = (x: number) => ((x + t) % 55) + 1;
    blocks.push([0, 1, 3, 10, 36, 40].map(shift).sort((a, b) => a - b));
    blocks.push([...[0, 41, 47, 13, 24].map(shift), 56 + (t % 5)].sort((a, b) => a - b));
  }
  return blocks;
}

/** Certificado compacto encontrado por busca sobre órbitas em quatro cópias de Z15.
 * Todos os pares aparecem 3 ou 4 vezes. Nenhuma tripla se repete. */
const BASE = [
  [43, 45, 58, 46, 3, 50],
  [2, 12, 43, 27, 5, 15],
  [55, 42, 8, 2, 25, 3],
  [8, 36, 31, 56, 2, 7],
  [21, 3, 17, 55, 33, 38],
  [55, 43, 44, 19, 40, 41],
  [27, 25, 24, 36, 56, 13],
  [7, 10, 15, 50, 42, 14],
  [1, 41, 28, 20, 50, 14],
  [25, 28, 9, 39, 19, 55],
  [43, 30, 23, 28, 49, 41],
  [19, 13, 24, 53, 42, 9],
  [7, 40, 36, 52, 5, 33],
  [18, 56, 23, 17, 32, 51],
  [17, 43, 9, 36, 18, 57],
  [9, 31, 40, 59, 10, 51],
  [51, 5, 49, 18, 55, 26],
  [52, 54, 26, 46, 51, 13],
  [40, 25, 53, 35, 17, 21],
  [37, 51, 41, 5, 50, 47],
  [32, 15, 10, 54, 31, 38],
  [30, 45, 8, 23, 25, 6],
  [5, 12, 21, 53, 9, 47],
  [51, 55, 43, 2, 24, 34],
  [6, 24, 33, 51, 26, 0],
];
export function design375(): number[][] {
  return BASE.flatMap((row) =>
    Array.from({ length: 15 }, (_, t) =>
      row.map((x) => 1 + 15 * Math.floor(x / 15) + ((x + t) % 15)).sort((a, b) => a - b),
    ),
  );
}
