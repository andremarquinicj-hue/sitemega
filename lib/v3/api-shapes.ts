/** Conversões compactas para respostas de API (sem enviar dados desnecessários ao celular). */
import type { ExactPortfolioReport } from './exact-evaluator';
import type { EngineResult } from './engine';

export function compactReport(r: ExactPortfolioReport) {
  return { sextets: r.sextets, bets: r.bets, cost: r.cost, distinctNumbers: r.distinctNumbers, probability: r.probability,
    favorable: r.favorable, expected: r.expected, bounds: r.bounds, certificates: r.certificates,
    prizedBetsDistribution: r.prizedBetsDistribution.slice(0, 12), overlapHistogram: r.overlap.histogram, maxIntersection: r.overlap.maxIntersection,
    elapsedMs: r.elapsedMs, engineVersion: r.engineVersion };
}
export function compactEngine(e: EngineResult) {
  return {
    engineVersion: e.engineVersion, input: e.input, randomBaseline: e.randomBaseline, gain: e.gain, explanation: e.explanation,
    warnings: e.warnings, elapsedMs: e.elapsedMs,
    selected: { id: e.selected.id, label: e.selected.label, bets: e.selected.bets, report: compactReport(e.selected.report), trace: e.selected.trace ?? null },
    candidates: e.candidates.map(c => ({ id: c.id, label: c.label, family: c.family, seed: c.seed, dominated: c.dominated, runtimeMs: c.runtimeMs,
      quadraPlus: c.report.probability.quadraPlus, quinaPlus: c.report.probability.quinaPlus, sena: c.report.probability.sena,
      twoOrMore: c.report.probability.twoOrMorePrizes, certifiedQuadra: c.report.certificates.quadraPlusOptimal,
      certifiedQuina: c.report.certificates.quinaPlusOptimal, maxIntersection: c.report.overlap.maxIntersection, cost: c.report.cost })),
  };
}
