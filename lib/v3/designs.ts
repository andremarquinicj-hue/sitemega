/**
 * Construções algébricas de "pair packings" para a Mega-Sena.
 *
 * Um conjunto de sextetos em que quaisquer dois compartilham no máximo UMA
 * dezena atinge exatamente o limite de Boole para quadra+ (nenhum sorteio
 * dá quadra em dois bilhetes ao mesmo tempo). O maior conjunto possível em
 * 60 dezenas tem no máximo 110 blocos (limite de Johnson:
 * ⌊60/6·⌊59/5⌋⌋ = 110). Construímos 94 blocos de forma determinística:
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
  const u = (Math.floor(x / 3) + Math.floor(y / 3)) % 3, v = ((x % 3) + (y % 3)) % 3;
  return 3 * u + v;
}
function gfMul(x: number, y: number): number {
  const a = Math.floor(x / 3), b = x % 3, c = Math.floor(y / 3), d = y % 3;
  const u = (((a * c - b * d) % 3) + 3) % 3, v = (a * d + b * c) % 3;
  return 3 * u + v;
}

/** 81 blocos do TD(6,9). Dezena do ponto (g, x) = 9g + x + 1 (1..54). */
export function transversalDesign69(): number[][] {
  const slopes = [0, 1, 2, 3, 4, 5]; // seis elementos distintos de GF(9)
  const blocks: number[][] = [];
  for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) {
    const block = slopes.map((m, g) => 9 * g + gfAdd(a, gfMul(b, m)) + 1);
    blocks.push(block.sort((x, y) => x - y));
  }
  return blocks;
}

let cached: number[][] | null = null;
/** Packing de 94 sextetos com interseção par a par ≤ 1 (determinístico). */
export const PAIR_PACKING_SIZE = 94;
export function pairPacking(): number[][] {
  if (cached) return cached.map(b => b.slice());
  const blocks = transversalDesign69();
  const extra = [55, 56, 57, 58, 59, 60];
  for (let g = 0; g < 6; g++) {
    const base = 9 * g + 1;
    blocks.push([base, base + 1, base + 2, base + 3, base + 4, extra[g]].sort((a, b) => a - b));
    blocks.push([base + 4, base + 5, base + 6, base + 7, base + 8, extra[(g + 1) % 6]].sort((a, b) => a - b));
  }
  blocks.push(extra.slice());
  cached = blocks;
  return blocks.map(b => b.slice());
}

/** Aplica uma permutação das 60 dezenas (preserva todas as interseções e probabilidades). */
export function relabel(blocks: number[][], permutation: number[]): number[][] {
  return blocks.map(b => b.map(n => permutation[n - 1]).sort((x, y) => x - y));
}
