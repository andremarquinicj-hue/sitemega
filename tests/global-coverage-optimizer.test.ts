import {describe,it,expect} from 'vitest';
import {megaBatch} from '../lib/v2-generator';
import {megaSevenBatch,expandSeven} from '../lib/mega-pool';
import {optimizePortfolio} from '../lib/global-coverage-optimizer';
import {analyzeMegaPortfolio,MEGA_SPACE} from '../lib/v2-coverage';

describe('Pesquisa combinatória mundial, sem promessas de previsão',()=>{
  it('gera 200 jogos simples reproduzíveis, válidos, distintos e sem modificar entradas',()=>{
    const initial=megaBatch(200,'quadra','diversity',821);
    const frozen=JSON.stringify(initial);
    const a=optimizePortfolio(initial,'quadra',2026,{steps:400,restarts:2});
    const b=optimizePortfolio(initial,'quadra',2026,{steps:400,restarts:2});
    expect(a).toEqual(b);
    expect(JSON.stringify(initial)).toBe(frozen);
    expect(a.tickets).toHaveLength(200);
    expect(new Set(a.tickets.map(t=>t.numbers.join(','))).size).toBe(200);
    expect(a.tickets.every(t=>t.numbers.length===6&&new Set(t.numbers).size===6&&t.numbers.every(n=>n>=1&&n<=60))).toBe(true);
    expect(a.trace.finalPenalty).toBeLessThanOrEqual(a.trace.startingPenalty);
  });
  it('auditoria independente mantém a chance exata da Sena para 200 jogos',()=>{
    const a=optimizePortfolio(megaBatch(200,'quina','diversity',13),'quina',67,{steps:100,restarts:1});
    const out=analyzeMegaPortfolio(a.tickets);
    expect(out.sena.probability).toBe(200/MEGA_SPACE);
    expect(out.quadraOrBetter.probability).toBeGreaterThan(out.quinaOrBetter.probability!);
  });
  it('aceita volantes de 7 números preservando sextetos distintos',()=>{
    const optimized=optimizePortfolio(megaSevenBatch(28,'quina',17),'quina',5,{steps:100,restarts:1});
    const six=expandSeven(optimized.tickets);
    expect(six).toHaveLength(196);
    expect(new Set(six.map(t=>t.numbers.join(','))).size).toBe(196);
  });
  it('rejeita entradas inválidas',()=>{
    expect(()=>optimizePortfolio([{numbers:[1,2,3,4,5,5]}],'quadra',4)).toThrow();
    expect(()=>optimizePortfolio([{numbers:[1,2,3,4,5,6]}],'quadra',3,{restarts:1,steps:5})).not.toThrow();
    expect(()=>optimizePortfolio([{numbers:[1,2,3,4,5,6]}],'impossível' as 'quina',4)).toThrow();
  });
});
