/** Auditoria reproduzível. Não acessa Neon nem gera apostas reais.
 * Execute: npm run audit:combinatorial
 */
import {comparePoolStrategies} from '../lib/mega-pool';
import {MEGA_SPACE} from '../lib/v2-coverage';
const seeds=[2026,27,301,410,777];
const focuses=['random','quadra','quina','sena','globalQuadra','globalQuina'] as const;
const total=Object.fromEntries(focuses.map(f=>[f,0])) as Record<(typeof focuses)[number],number>;
console.log('Auditoria de cobertura Mega-Sena — 10 cotistas × R$120 — 200 apostas simples distintas');
console.log('Chances de quadra ou premiação superior (%):');
for(const seed of seeds){
  const analysis=comparePoolStrategies(10,120,'simple6',seed);
  if(analysis.plan.stake!==1200||analysis.candidates.length!==6)throw Error('Planejamento inválido.');
  const row=[String(seed)];
  for(const focus of focuses){
    const candidate=analysis.candidates.find(c=>c.focus===focus);
    if(!candidate)throw Error(`Estratégia ausente: ${focus}`);
    if(candidate.coverage.unique!==200||candidate.coverage.sena.probability!==200/MEGA_SPACE)throw Error('Chances de Sena incorretas.');
    const value=candidate.coverage.quadraOrBetter.probability;
    if(value===null)throw Error('Auditoria exata não disponível.');
    total[focus]+=value*100;
    row.push((value*100).toFixed(5));
  }
  console.log(row.join(';'));
}
console.log('MÉDIA;'+focuses.map(f=>(total[f]/seeds.length).toFixed(5)).join(';'));
console.log('Focos: seed;'+focuses.join(';'));
console.log('Aviso: resultados sobre carteiras testadas, não garantia preditiva.');
