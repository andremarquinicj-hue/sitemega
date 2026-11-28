import {describe,it,expect} from 'vitest';
import {buildPoolPlan,comparePoolStrategies} from '../lib/mega-pool';
import {megaSingleRates,MEGA_SPACE} from '../lib/v2-coverage';

describe('LottoMind 2.3 — certificação de cobertura e recomendações',()=>{
  it('aceita 1 participante e R$60 para dez jogos, sem tratar como bolão oficial',()=>{
    const plan=buildPoolPlan(1,60,'simple6');
    expect(plan.purchasedBets).toBe(10);
    expect(plan.stake).toBe(60);
    expect(plan.formalQuotaEligible).toBe(false);
    expect(()=>buildPoolPlan(1,60,'official7')).toThrow();
  });
  for(const count of [1,5,8,10]){
    it(`certifica o ótimo de quadra e quina para ${count} jogos simples`,()=>{
      const out=comparePoolStrategies(1,count*6,'simple6',12345+count);
      expect(out.science.mode).toBe('weekly-optimum');
      expect(out.science.optimumCertified).toBe(true);
      const selection=out.candidates.find(x=>x.focus==='sena')!;
      expect(selection.coverage.numberCount).toBe(count*6);
      expect(out.science.choices.quadra.chance).toBeCloseTo(count*megaSingleRates().quadraOrBetter,12);
      expect(out.science.choices.quina.chance).toBeCloseTo(count*megaSingleRates().quinaOrBetter,12);
      expect(out.science.senaProbability).toBeCloseTo(count/MEGA_SPACE,12);
    });
  }
  it('não alega ótimo global quando há mais de dez jogos',()=>{
    const out=comparePoolStrategies(1,66,'simple6',77);
    expect(out.science.optimumCertified).toBe(false);
    expect(out.science.choices.quadra.chance).toBeGreaterThanOrEqual(0);
    expect(out.science.choices.quadra.chance).toBeLessThanOrEqual(out.science.maxQuadraBound+1e-12);
    expect(out.science.senaProbability).toBe(11/MEGA_SPACE);
  });
  it('compara as seis carteiras com custo idêntico para 200 jogos, sem alegar previsão',()=>{
    const out=comparePoolStrategies(10,120,'simple6',2026);
    expect(out.plan.stake).toBe(1200);
    expect(out.candidates).toHaveLength(6);
    expect(out.science.optimumCertified).toBe(false);
    expect(out.science.choices.quadra.chance).toBeGreaterThanOrEqual(
      out.science.choices.quadra.randomChance-1e-12);
    expect(out.science.choices.quina.chance).toBeGreaterThanOrEqual(
      out.science.choices.quina.randomChance-1e-12);
    expect(out.candidates.every(c=>c.coverage.sena.probability===200/MEGA_SPACE)).toBe(true);
    expect(out.science.fairnessNote).toContain('Nenhum método');
  });
});
