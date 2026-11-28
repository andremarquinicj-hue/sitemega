/** Auditoria científica de carteiras da Mega-Sena.
 * Não usa dados históricos para inferir dezenas. Compara coberturas EXATAS
 * de carteiras prontas; limites superiores são consequências da desigualdade
 * da união de eventos, e não promessas sobre resultados futuros.
 */
import {megaSingleRates,MEGA_SPACE} from './v2-coverage';
import type {PoolCandidate,PoolFocus,PoolPlan} from './mega-pool';

export type VerifiedObjective = 'quadra'|'quina'|'sena';
export type ScienceChoice = {focus:PoolFocus;label:string;chance:number;randomChance:number;gainPoints:number;reason:string};
export type ScientificPortfolioReport = {
  mode:'weekly-optimum'|'portfolio-comparison';
  gameCount:number;
  source:'exact-combinatorics';
  optimumCertified:boolean;
  optimumReason:string;
  maxQuadraBound:number;
  maxQuinaBound:number;
  senaProbability:number;
  choices:Record<VerifiedObjective,ScienceChoice>;
  riskNote:string;
  fairnessNote:string;
};

function compare(candidates:PoolCandidate[],key:'quadraOrBetter'|'quinaOrBetter'|'sena'):PoolCandidate{
  const eligible=candidates.filter(x=>x.coverage[key].probability!==null);
  if(!eligible.length)throw Error('Sem dados suficientes para comparar as probabilidades.');
  return eligible.reduce((best,x)=>((x.coverage[key].probability??0)>(best.coverage[key].probability??0)+1e-15)?x:best);
}

export function auditScience(candidates:PoolCandidate[],plan:PoolPlan):ScientificPortfolioReport{
  if(candidates.length<2||!candidates.some(c=>c.focus==='random'))throw Error('Comparação de carteiras incompleta.');
  const n=plan.equivalentGames;
  const rates=megaSingleRates();
  const quadraBound=Math.min(1,n*rates.quadraOrBetter),quinaBound=Math.min(1,n*rates.quinaOrBetter);
  const random=candidates.find(c=>c.focus==='random')!;
  // Para no máximo dez sextetos disjuntos, dois bilhetes não podem acertar >=4
  // no MESMO sorteio: seriam necessários oito acertos distintos entre seis.
  // Logo, a união dos eventos iguala a soma das probabilidades individuais.
  // Esse é um LIMITE SUPERIOR universal e portanto um certificado de ótimo.
  const disjoint=candidates.find(c=>c.focus==='sena');
  const maxWithoutRepeats=plan.format==='simple6'&&n<=10;
  const certified=Boolean(maxWithoutRepeats&&disjoint?.coverage.numberCount===n*6&&
    disjoint?.coverage.quadraOrBetter.probability!==null&&
    Math.abs(disjoint.coverage.quadraOrBetter.probability!-quadraBound)<1e-12&&
    Math.abs(disjoint.coverage.quinaOrBetter.probability!-quinaBound)<1e-12);
  const choices={} as Record<VerifiedObjective,ScienceChoice>;
  const specifications:[VerifiedObjective,'quadraOrBetter'|'quinaOrBetter'|'sena'][]=[
    ['quadra','quadraOrBetter'],['quina','quinaOrBetter'],['sena','sena']
  ];
  for(const [objective,key] of specifications){
    const top=certified?disjoint!:objective==='sena'?(candidates.find(c=>c.focus==='sena')??compare(candidates,key)):compare(candidates,key);
    const chance=top.coverage[key].probability!;
    const reference=random.coverage[key].probability!;
    choices[objective]={focus:top.focus,label:top.label,chance,randomChance:reference,
      gainPoints:(chance-reference)*100,
      reason:certified?'Limite teórico atingido por apostas de seis dezenas sem sobreposição.':
        objective==='sena'?'Toda carteira de combinações diferentes com mesmo custo tem a mesma chance de Sena.':
          'Maior cobertura calculada entre as carteiras desta execução; não garante ótimo global.'};
  }
  return {mode:certified?'weekly-optimum':'portfolio-comparison',gameCount:n,
    source:'exact-combinatorics',optimumCertified:certified,
    optimumReason:certified?
      'Certificado: cada dezena aparece uma vez nos dez (ou menos) jogos; eventos de quadra+/quina+ não se sobrepõem. A cobertura iguala o limite superior de Boole, logo é ótima para este número de apostas simples.':
      'Maior cobertura entre os conjuntos testados, mas sem prova de ótimo global. Em volantes de sete dezenas a sobreposição entre sextetos é inevitável.',
    maxQuadraBound:quadraBound,maxQuinaBound:quinaBound,senaProbability:n/MEGA_SPACE,
    choices,
    riskNote:`Probabilidade de NÃO obter sequer uma quadra com o conjunto recomendado: ${((1-choices.quadra.chance)*100).toFixed(3).replace('.',',')}%. O custo deve ser tratado como gasto, não investimento.`,
    fairnessNote:'Nenhum método eleva a chance individual da combinação sorteada num processo uniforme. Comparação de cobertura combinatória não demonstra previsibilidade. Números quentes, atrasados ou Fibonacci não recebem bônus sem teste prospectivo.'
  };
}
