import { SINGLE, TOTAL_OUTCOMES as M } from './combinatorics';

/** Média sobre amostras uniformes de n sextetos distintos, sem reposição. */
export function randomCoverage(n: number, favorable: number = SINGLE.atLeast4) {
  if (
    !Number.isInteger(n) ||
    n < 0 ||
    n > M ||
    !Number.isInteger(favorable) ||
    favorable < 0 ||
    favorable > M
  )
    throw Error('Contagem inválida');
  if (n > M - favorable) return 1;
  let logMiss = 0;
  for (let i = 0; i < n; i++) logMiss += Math.log1p(-favorable / (M - i));
  return -Math.expm1(logMiss);
}

/** Remova apostas que compartilham ≥3 dezenas até sobrar uma família linear em triplas.
 * Cada remoção perde ≥504 eventos de Boole. No restante, no máximo três ganham
 * por resultado. Logo a perda é ≥ 2/3 da soma das interseções de pares.
 * Os 15m pares de dezenas ocupam 1770 posições, com colisões mínimas nos
 * multiplicadores consecutivos q e q+1. Prova completa no relatório. */
export function upperQuadra(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 2000) throw Error('Quantidade inválida');
  let minLoss = Infinity;
  for (let m = 1; m <= n; m++) {
    const q = Math.floor((15 * m) / 1770),
      r = (15 * m) % 1770;
    const collisions = (1770 * q * (q - 1)) / 2 + r * q;
    minLoss = Math.min(minLoss, (n - m) * 504 + 24 * collisions);
  }
  return Math.min(M, n * SINGLE.atLeast4 - minLoss);
}
