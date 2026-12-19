/** Tabela por quantidade de dezenas em https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
 * O aplicativo não compra nem registra apostas. */
import { C, SIMPLE_PRICE } from './combinatorics';

export type PoolRules = {
  unitPrice: number;
  minQuotas: number;
  maxQuotas: number;
  minQuotaValue: number;
  minPoolValue: number;
  maxBetsPerReceipt: number;
  serviceFeeMax: number;
  checkedAt: string;
};
export const CAIXA_POOL_RULES_2026: PoolRules = {
  unitPrice: SIMPLE_PRICE,
  minQuotas: 2,
  maxQuotas: 100,
  minQuotaValue: 7,
  minPoolValue: 18,
  maxBetsPerReceipt: 10,
  serviceFeeMax: 0.35,
  checkedAt: '2026-12-17',
};
export const MEGA_DA_VIRADA_2026 = {
  bettingDeadline: '2026-12-31T22:00:00-03:00',
  drawDate: '2027-01-01T11:00:00-03:00',
  note: 'Prêmio principal não acumula. Datas divulgadas pela CAIXA em novembro/2026; confirme no canal oficial.',
};

export function formatRules(pick: number, rules = CAIXA_POOL_RULES_2026) {
  if (!Number.isInteger(pick) || pick < 6 || pick > 20) throw Error('Dezenas inválidas');
  const price = rules.unitPrice * C(pick, 6);
  const maxBets = Math.min(rules.maxBetsPerReceipt, [7, 4, 3, 2, 1, 1][pick - 15] ?? 10);
  const maxQuotas = Math.min(rules.maxQuotas, pick === 6 ? 8 : pick === 7 ? 50 : 100);
  const minQuota = Math.max(rules.minQuotaValue, pick === 6 ? 7 : pick <= 9 ? 8 : price / 100);
  const minPool = Math.max(rules.minPoolValue, price);
  return { price, maxBets, maxQuotas, minQuota, minPool };
}

/** Preenche primeiro os recibos iniciais, reservando o mínimo para os demais. */
export function receiptSizes(n: number, max: number, min: number) {
  const size = Math.ceil(n / max),
    out: number[] = [];
  if (size * min > n) min = 1; // expor o impedimento no plano
  for (let i = 1; i <= size; i++) {
    const b = Math.min(max, n - (size - i) * min);
    out.push(b);
    n -= b;
  }
  return out;
}

export type PoolOption = {
  id: string;
  label: string;
  pick: number;
  bets: number;
  sextets: number;
  cost: number;
  remainder: number;
  mode: 'grupo-proprio' | 'bolao-caixa';
  receipts: {
    bets: number;
    value: number;
    quotas: number;
    quotaValue: number;
    valid: boolean;
    issue?: string;
  }[];
  perParticipant: number;
  officialQuotaCompliant: boolean;
  issues: string[];
};

export function planPool(
  participants: number,
  perPerson: number,
  picks: number[] = [6, 7, 8],
  rules = CAIXA_POOL_RULES_2026,
): { budget: number; options: PoolOption[]; notes: string[] } {
  if (!Number.isInteger(participants) || participants < 1 || participants > 100)
    throw Error('Participantes: 1 a 100.');
  if (!Number.isFinite(perPerson) || perPerson < 1 || perPerson > 100000)
    throw Error('Contribuição inválida.');
  const budget = Math.round(participants * perPerson * 100) / 100;
  const options: PoolOption[] = [];
  for (const pick of picks) {
    const { price, maxBets, maxQuotas, minQuota, minPool } = formatRules(pick, rules);
    const bets = Math.floor((budget + 1e-9) / price);
    if (bets < 1) continue;
    const cost = bets * price;
    // (a) Grupo próprio: alguém registra as apostas comuns e o grupo formaliza a divisão por escrito.
    options.push({
      id: `self-${pick}`,
      label: `${bets} apostas de ${pick} dezenas — grupo próprio`,
      pick,
      bets,
      sextets: bets * C(pick, 6),
      cost,
      remainder: +(budget - cost).toFixed(2),
      mode: 'grupo-proprio',
      receipts: [],
      perParticipant: +(cost / participants).toFixed(2),
      officialQuotaCompliant: false,
      issues: [
        'Sem tarifa de serviço. Não gera cotas oficiais: o prêmio sai no bilhete de quem registrou; formalize a divisão por escrito e compartilhe fotos dos bilhetes antes do sorteio.',
      ],
    });
    // (b) Bolão Caixa com uma cota por participante em cada recibo.
    if (participants >= rules.minQuotas) {
      const receipts: PoolOption['receipts'] = [];
      const min = Math.ceil((Math.max(minPool, participants * minQuota) - 1e-8) / price);
      for (const b of receiptSizes(bets, maxBets, min)) {
        const value = b * price,
          quotaValue = value / participants;
        const problems: string[] = [];
        if (quotaValue + 1e-9 < minQuota)
          problems.push(`cota de R$ ${quotaValue.toFixed(2)} < mínimo R$ ${minQuota.toFixed(2)}`);
        if (value + 1e-9 < minPool)
          problems.push(`recibo de R$ ${value.toFixed(2)} < mínimo R$ ${minPool.toFixed(2)}`);
        if (participants > maxQuotas) problems.push('cotas acima do máximo');
        receipts.push({
          bets: b,
          value,
          quotas: participants,
          quotaValue: +quotaValue.toFixed(2),
          valid: problems.length === 0,
          issue: problems.join('; ') || undefined,
        });
      }
      const ok = receipts.every((r) => r.valid);
      const maxQuotasPerReceipt = Math.min(
        maxQuotas,
        Math.floor((Math.min(maxBets, bets) * price + 1e-8) / minQuota),
      );
      options.push({
        id: `caixa-${pick}`,
        label: `${bets} apostas de ${pick} dezenas — Bolão Caixa (${receipts.length} recibo(s))`,
        pick,
        bets,
        sextets: bets * C(pick, 6),
        cost,
        remainder: +(budget - cost).toFixed(2),
        mode: 'bolao-caixa',
        receipts,
        perParticipant: +(cost / participants).toFixed(2),
        officialQuotaCompliant: ok,
        issues: ok
          ? [
              'Cada participante recebe comprovante de cota em cada recibo. Se as cotas forem compradas prontas na lotérica, pode haver tarifa de até 35%.',
            ]
          : [
              `Inválido com ${participants} cotas iguais: ${receipts.find((r) => !r.valid)?.issue}. Com recibos de ${Math.min(maxBets, bets)} apostas de ${pick} dezenas cabem no máximo ${maxQuotasPerReceipt} cotas.`,
            ],
      });
    }
  }
  return {
    budget,
    options,
    notes: [
      'Tabela CAIXA de 17/12/2026. Com 6 dezenas são até 8 cotas de no mínimo R$ 7. Com 7 são até 50 de no mínimo R$ 8. Valores sem tarifa. Confirme o arredondamento das cotas na lotérica.',
      `Mega da Virada 2026: apostas até 22h de 31/12/2026; sorteio em 01/01/2027 às 11h.`,
      'Participantes dividem o prêmio; não multiplicam a chance. A chance é a da carteira inteira.',
    ],
  };
}
