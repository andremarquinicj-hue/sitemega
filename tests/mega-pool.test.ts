import {describe,it,expect} from 'vitest';
import {buildPoolPlan,megaSevenBatch,expandSeven,comparePoolStrategies,retrospectivePool} from '../lib/mega-pool';
import {analyzeMegaPortfolio,MEGA_SPACE} from '../lib/v2-coverage';
import {megaBatch} from '../lib/v2-generator';
import type {Draw} from '../lib/rules';

describe('Bolão da Mega da Virada - cobertura',()=>{
  it('dez cotistas R$120, 200 jogos simples únicos sem taxas',()=>{
    const p=buildPoolPlan(10,120,'simple6');
    expect(p.budget).toBe(1200); expect(p.purchasedBets).toBe(200);expect(p.equivalentGames).toBe(200);
    expect(p.stake).toBe(1200);expect(p.remainder).toBe(0);expect(p.formalQuotaEligible).toBe(false);
  });
  it('28 volantes de sete dezenas, três recibos oficiais de dez cotas',()=>{
    const p=buildPoolPlan(10,120,'official7');
    expect(p.purchasedBets).toBe(28);expect(p.equivalentGames).toBe(196);
    expect(p.stake).toBe(1176);expect(p.remainder).toBe(24);expect(p.perPersonStake).toBe(117.6);
    expect(p.formalQuotaEligible).toBe(true);expect(p.receipts.map(x=>x.bets)).toEqual([10,10,8]);
    expect(p.receipts.map(x=>x.perShare)).toEqual([42,42,33.6]);
  });
  it('não cria recibo com cota abaixo de R$8',()=>{
    const p=buildPoolPlan(10,30,'official7'); // 7 apostas custam 294, cotista R$29,40
    expect(p.formalQuotaEligible).toBe(true);
    expect(p.receipts.every(x=>x.perShare>=8)).toBe(true);
  });
  it('cada volante de sete representa sete sextetos, todos distintos',()=>{
    const seven=megaSevenBatch(28,'quadra',12);
    const six=expandSeven(seven);
    expect(six).toHaveLength(196);
    expect(new Set(six.map(x=>x.numbers.join(','))).size).toBe(196);
    expect(six.every(x=>x.numbers.length===6)).toBe(true);
  });
  it('sena tem chance idêntica em 200 jogos distintos, independentemente da abordagem',()=>{
    const a=analyzeMegaPortfolio(megaBatch(200,'sena','random',10));
    const b=analyzeMegaPortfolio(megaBatch(200,'quadra','diversity',11));
    expect(a.sena.probability).toBeCloseTo(200/MEGA_SPACE,14);
    expect(b.sena.probability).toEqual(a.sena.probability);
  });
  it('a comparação inclui a cobertura exata de quadra+/quina+ e todos os 6 focos',()=>{
    const r=comparePoolStrategies(10,120,'simple6',100);
    expect(r.candidates).toHaveLength(6);
    expect(r.sameSenaProbability).toBe(true);
    expect(r.bestQuadra).toBeTruthy();expect(r.bestQuina).toBeTruthy();
    for(const c of r.candidates){
      expect(c.coverage.count).toBe(200);
      expect(c.coverage.quadraOrBetter.method).toBe('exact');
      expect(c.coverage.quinaOrBetter.method).toBe('exact');
      expect(c.coverage.quadraOrBetter.probability).toBeGreaterThan(c.coverage.quinaOrBetter.probability!);
    }
  });
  it('comparação histórica apenas consulta resultados válidos, sem alegar previsão',()=>{
    const base:Draw={lottery:'megasena',contest:3091,date:'2026-11-26',nextDate:null,
      numbers:[4,19,22,23,28,37],secondNumbers:null,extra:null,prizeEstimate:null,payouts:[],fetchedAt:'',source:'teste'};
    const h=retrospectivePool([{numbers:[4,19,22,23,28,37]}],[base]);
    expect(h?.draws).toBe(1);expect(h?.withSena).toBe(1);expect(h?.senaTicketHits).toBe(1);
    expect(h?.note).toContain('não');
  });
  it('rejeita contribuições inválidas',()=>{
    // Um participante com apostas simples é permitido (planejamento individual); bolão oficial exige 2+.
    expect(()=>buildPoolPlan(1,120,'official7')).toThrow();
    expect(()=>buildPoolPlan(10,0,'official7')).toThrow();
  });
});
