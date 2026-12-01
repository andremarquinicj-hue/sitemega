/**
 * Planejador de bolão — LottoMind AI 3.0 (Mega-Sena / Mega da Virada).
 *
 * Regras de referência (CAIXA, conferidas em 29/11/2026 em fontes jornalísticas
 * que reproduzem o regulamento; CONFIRME na lotérica antes de registrar):
 *  - Aposta simples (6 dezenas): R$ 6,00. m dezenas: R$ 6 × C(m,6).
 *  - Bolão Caixa: 2 a 100 cotas; valor mínimo do bolão R$ 18,00; cota mínima R$ 7,00;
 *    até 10 apostas por recibo, todas com a mesma quantidade de dezenas.
 *  - Cotas de bolões montados pela lotérica: tarifa de serviço de até 35% sobre a cota.
 *    Bolão registrado pelo próprio grupo não paga essa tarifa.
 *  - Mega da Virada 2026: apostas até 22h de 31/12/2026; sorteio em 01/01/2027, 11h.
 * O aplicativo NÃO registra nem compra apostas.
 */
import { C, SIMPLE_PRICE } from './combinatorics';

export type PoolRules = { unitPrice: number; minQuotas: number; maxQuotas: number; minQuotaValue: number; minPoolValue: number;
  maxBetsPerReceipt: number; serviceFeeMax: number; checkedAt: string };
export const CAIXA_POOL_RULES_2026: PoolRules = { unitPrice: SIMPLE_PRICE, minQuotas: 2, maxQuotas: 100, minQuotaValue: 7, minPoolValue: 18,
  maxBetsPerReceipt: 10, serviceFeeMax: 0.35, checkedAt: '2026-11-29' };
export const MEGA_DA_VIRADA_2026 = { bettingDeadline: '2026-12-31T22:00:00-03:00', drawDate: '2027-01-01T11:00:00-03:00',
  note: 'Prêmio principal não acumula. Datas divulgadas pela CAIXA em novembro/2026; confirme no canal oficial.' };

export type PoolOption = {
  id: string; label: string; pick: number; bets: number; sextets: number; cost: number; remainder: number;
  mode: 'grupo-proprio' | 'bolao-caixa';
  receipts: { bets: number; value: number; quotas: number; quotaValue: number; valid: boolean; issue?: string }[];
  perParticipant: number; officialQuotaCompliant: boolean; issues: string[];
};

export function planPool(participants: number, perPerson: number, picks: number[] = [6, 7, 8], rules = CAIXA_POOL_RULES_2026): { budget: number; options: PoolOption[]; notes: string[] } {
  if (!Number.isInteger(participants) || participants < 1 || participants > 100) throw Error('Participantes: 1 a 100.');
  if (!Number.isFinite(perPerson) || perPerson < 1 || perPerson > 100000) throw Error('Contribuição inválida.');
  const budget = Math.round(participants * perPerson * 100) / 100;
  const options: PoolOption[] = [];
  for (const pick of picks) {
    const price = rules.unitPrice * C(pick, 6);
    const bets = Math.floor((budget + 1e-9) / price);
    if (bets < 1) continue;
    const cost = bets * price;
    // (a) Grupo próprio: alguém registra as apostas comuns e o grupo formaliza a divisão por escrito.
    options.push({ id: `self-${pick}`, label: `${bets} apostas de ${pick} dezenas — grupo próprio`, pick, bets, sextets: bets * C(pick, 6), cost,
      remainder: +(budget - cost).toFixed(2), mode: 'grupo-proprio', receipts: [], perParticipant: +(cost / participants).toFixed(2),
      officialQuotaCompliant: false,
      issues: ['Sem tarifa de serviço. Não gera cotas oficiais: o prêmio sai no bilhete de quem registrou; formalize a divisão por escrito e compartilhe fotos dos bilhetes antes do sorteio.'] });
    // (b) Bolão Caixa com uma cota por participante em cada recibo.
    if (participants >= rules.minQuotas) {
      const receipts: PoolOption['receipts'] = [];
      for (let k = 0; k < bets; k += rules.maxBetsPerReceipt) {
        const b = Math.min(rules.maxBetsPerReceipt, bets - k), value = b * price, quotaValue = value / participants;
        const problems: string[] = [];
        if (quotaValue + 1e-9 < rules.minQuotaValue) problems.push(`cota de R$ ${quotaValue.toFixed(2)} < mínimo R$ ${rules.minQuotaValue.toFixed(2)}`);
        if (value + 1e-9 < rules.minPoolValue) problems.push(`recibo de R$ ${value.toFixed(2)} < mínimo R$ ${rules.minPoolValue.toFixed(2)}`);
        if (participants > rules.maxQuotas) problems.push('cotas acima do máximo');
        receipts.push({ bets: b, value, quotas: participants, quotaValue: +quotaValue.toFixed(2), valid: problems.length === 0, issue: problems.join('; ') || undefined });
      }
      const ok = receipts.every(r => r.valid);
      const maxQuotasPerReceipt = Math.floor((Math.min(rules.maxBetsPerReceipt, bets) * price) / rules.minQuotaValue);
      options.push({ id: `caixa-${pick}`, label: `${bets} apostas de ${pick} dezenas — Bolão Caixa (${receipts.length} recibo(s))`, pick, bets,
        sextets: bets * C(pick, 6), cost, remainder: +(budget - cost).toFixed(2), mode: 'bolao-caixa', receipts,
        perParticipant: +(cost / participants).toFixed(2), officialQuotaCompliant: ok,
        issues: ok ? ['Cada participante recebe comprovante de cota em cada recibo. Se as cotas forem compradas prontas na lotérica, pode haver tarifa de até 35%.']
          : [`Inválido com ${participants} cotas iguais: ${receipts.find(r => !r.valid)?.issue}. Com recibos de ${Math.min(rules.maxBetsPerReceipt, bets)} apostas de ${pick} dezenas cabem no máximo ${maxQuotasPerReceipt} cotas.`] });
    }
  }
  return { budget, options, notes: [
    'Regras de bolão conferidas em 29/11/2026 (cota mínima R$ 7, bolão mínimo R$ 18, 2–100 cotas, até 10 apostas por recibo). Confirme na lotérica.',
    `Mega da Virada 2026: apostas até 22h de 31/12/2026; sorteio em 01/01/2027 às 11h.`,
    'Participantes dividem o prêmio; não multiplicam a chance. A chance é a da carteira inteira.',
  ] };
}
