/** Auditoria reproduzível. Execute: npm.cmd run audit:science */
import {comparePoolStrategies} from '../lib/mega-pool';
import {megaSingleRates,MEGA_SPACE} from '../lib/v2-coverage';

const rates=megaSingleRates();
for(const count of [1,5,8,10]){
  const out=comparePoolStrategies(1,count*6,'simple6',2026+count);
  if(!out.science.optimumCertified||out.science.choices.quadra.focus!=='sena')
    throw Error('O certificado analítico para poucos jogos falhou.');
  if(Math.abs(out.science.choices.quadra.chance-count*rates.quadraOrBetter)>1e-12 ||
     Math.abs(out.science.choices.quina.chance-count*rates.quinaOrBetter)>1e-12)
    throw Error('Cobertura do certificado difere da identidade combinatória.');
  console.log(`${count} jogos · Quadra+ ${(100*out.science.choices.quadra.chance).toFixed(6)}% · Quina+ ${(100*out.science.choices.quina.chance).toFixed(6)}% · certificado OK`);
}
const group=comparePoolStrategies(10,120,'simple6',2026);
if(group.science.optimumCertified||group.candidates.length!==6||group.science.senaProbability!==200/MEGA_SPACE)
  throw Error('Auditoria do grupo inconsistente.');
console.log(`200 jogos · quadra+ ${(100*group.science.choices.quadra.chance).toFixed(6)}% · Sena ${(100*group.science.senaProbability).toFixed(8)}%`);
console.log('Concluído: auditoria matemática 2.3 aprovada. Os algoritmos não preveem dezenas.');
