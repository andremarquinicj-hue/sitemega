/** Planejamento de bolões da Mega-Sena / Mega da Virada.
 * Sem inferência preditiva: compara distribuições de combinações, não dezenas 'quentes'.
 * As probabilidades de quadra+ e quina+ vêm da união EXATA dos sorteios favoráveis
 * para até 500 apostas simples equivalentes (v2-coverage).
 */
import {seeded,uniformSample} from './math';
import {optimizePortfolio,type OptimizationTrace} from './global-coverage-optimizer';
import {megaBatch} from './v2-generator';
import {analyzeMegaPortfolio,budgetScenario,MEGA_PRICE,MEGA_SPACE,type PortfolioCoverage} from './v2-coverage';
import type {Draw,Ticket,DiversityGoal} from './rules';
import {auditScience, type ScientificPortfolioReport} from './portfolio-science';

export type PoolFormat='simple6'|'official7';
export type PoolFocus='random'|'quadra'|'quina'|'sena'|'globalQuadra'|'globalQuina';
export type PoolReceipt={index:number;from:number;to:number;bets:number;total:number;perShare:number;eligible:boolean};
export type PoolPlan={format:PoolFormat;participants:number;perPersonBudget:number;budget:number;stake:number;remainder:number;
  purchasedBets:number;equivalentGames:number;perPersonStake:number;receipts:PoolReceipt[];formalQuotaEligible:boolean;
  explanation:string;};
export type PoolHistorical={draws:number;firstContest:number|null;lastContest:number|null;withQuadraOrMore:number;
  withQuinaOrMore:number;withSena:number;quadraTicketHits:number;quinaTicketHits:number;senaTicketHits:number;
  note:string};
export type PoolCandidate={focus:PoolFocus;label:string;tickets:Ticket[];equivalent:Ticket[];coverage:PortfolioCoverage;
  historical:PoolHistorical|null;optimization?:OptimizationTrace};
export type PoolComparison={plan:PoolPlan;candidates:PoolCandidate[];bestQuadra:PoolFocus;bestQuina:PoolFocus;
  sameSenaProbability:boolean;referenceDraws:number;science:ScientificPortfolioReport;disclaimer:string};

const labels:Record<PoolFocus,string>={random:'Aleatório uniforme',quadra:'Cobertura de quadras',quina:'Cobertura de quinas',sena:'Máxima diversidade de dezenas',globalQuadra:'Pesquisa combinatória · Quadra',globalQuina:'Pesquisa combinatória · Quina'};

/** Regras da CAIXA conferidas em 29/11/2026: R$42 por aposta de 7 dezenas,
 * 2–100 cotas, cota mínima R$7, bolão mínimo R$18, até 10 apostas por recibo.
 * (A versão 2.3 usava R$8 e 50 cotas, valores desatualizados.)
 * Para seis dezenas, 10 cotas oficiais NÃO são válidas: mínimo R$7 por cota e
 * até dez jogos por recibo (um recibo de dez simples custa apenas R$60).
 */
export function buildPoolPlan(participants:number,perPersonBudget:number,format:PoolFormat):PoolPlan{
  if(!Number.isInteger(participants)||participants<1||participants>50)throw Error('Informe entre 1 e 50 participantes.');
  if(format==='official7'&&participants<2)throw Error('Bolão oficial requer pelo menos dois cotistas.');
  if(!Number.isFinite(perPersonBudget)||perPersonBudget<6||perPersonBudget>5000)throw Error('Informe contribuição de R$ 6 a R$ 5.000 por pessoa.');
  const budget=+(participants*perPersonBudget).toFixed(2);
  if(budget>1000000)throw Error('Orçamento acima do limite do simulador.');
  if(format==='simple6'){
    const estimate=budgetScenario(budget,participants);
    const games=Math.min(500,estimate.games);
    const stake=games*MEGA_PRICE;
    return {format,participants,perPersonBudget,budget,stake,remainder:+(budget-stake).toFixed(2),
      purchasedBets:games,equivalentGames:games,perPersonStake:+(stake/participants).toFixed(2),
      receipts:[],formalQuotaEligible:false,
      explanation:participants===1?'Planejamento de apostas individuais simples, sem qualquer compra efetuada.':'Apostas simples separadas, não cotas oficiais. Para combinar divisão de prêmios com familiares, formalize as condições e guarde os comprovantes; sem taxas administrativas incluídas.'};
  }
  if(format!=='official7')throw Error('Tipo de bolão não reconhecido.');
  if(participants>100)throw Error('O Bolão Caixa admite até 100 cotas.');
  let n=Math.min(70,Math.floor((budget+1e-7)/42));
  // Cada recibo admite até 10 bilhetes. Com participantes cotistas em todos os
  // recibos, o custo mínimo de cada recibo será de R$8 por participante.
  while(n>0){
    const last=n%10;
    const short=(last||10)*42;
    if(short/participants>=7)break;
    n--;
  }
  const stake=n*42,receipts:PoolReceipt[]=[];
  for(let k=0;k<n;k+=10){const bets=Math.min(10,n-k),total=bets*42;
    receipts.push({index:receipts.length+1,from:k+1,to:k+bets,bets,total,perShare:+(total/participants).toFixed(2),eligible:total/participants>=7});}
  return {format,participants,perPersonBudget,budget,stake,remainder:+(budget-stake).toFixed(2),
    purchasedBets:n,equivalentGames:n*7,perPersonStake:+(stake/participants).toFixed(2),receipts,formalQuotaEligible:n>0&&receipts.every(x=>x.eligible),
    explanation:'Cada aposta de 7 dezenas equivale a sete combinações de 6 dezenas e custa R$42. Recibos oficiais de até 10 apostas, com cotas iguais e valor mínimo de R$7 por cotista em cada recibo. Confirme os detalhes e registre o bolão na CAIXA; gerar números no aplicativo não compra apostas.'};
}

export function expandSeven(tickets:Ticket[]):Ticket[]{
  const results:Ticket[]=[];
  for(const ticket of tickets){if(ticket.numbers.length!==7)throw Error('Esperadas sete dezenas por volante.');
    const nums=[...ticket.numbers].sort((a,b)=>a-b);
    if(new Set(nums).size!==7||nums.some(n=>!Number.isInteger(n)||n<1||n>60))throw Error('Volante inválido.');
    for(let skip=0;skip<7;skip++)results.push({numbers:nums.filter((_,i)=>i!==skip)});
  }
  return results;
}

/** Heurística para 7 dezenas. Não acessa resultados passados. Seleciona candidatos
 * sem repetição de seis dezenas equivalentes entre bilhetes distintos. */
export function megaSevenBatch(count:number,focus:PoolFocus,seed:number):Ticket[]{
  if(!Number.isInteger(count)||count<1||count>70)throw Error('Solicite de 1 a 70 volantes de 7 dezenas.');
  const rng=seeded(seed),universe=Array.from({length:60},(_,i)=>i+1);
  const used=new Set<string>(),tickets:Ticket[]=[],appearances=new Uint16Array(61),pairUses=new Uint16Array(61*61);
  const score=(nums:number[]):number=>{
    let result=0;
    for(const n of nums)result+=appearances[n]*16;
    for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){
      const hits=pairUses[nums[i]*61+nums[j]];
      result+=focus==='quadra'?25*hits*hits:focus==='quina'?10*hits*hits:focus==='sena'?3*hits*hits:0;
    }
    for(const old of tickets){
      let common=0;for(const n of nums)if(old.numbers.includes(n))common++;
      if(common>=6)return Infinity;
      if(focus==='quadra'&&common>=2)result+=Math.pow(common-1,2)*75;
      if(focus==='quina'&&common>=4)result+=Math.pow(common-3,2)*160;
    }
    return result;
  };
  for(let j=0;j<count;j++){
    let best:number[]|null=null,bestScore=Infinity;
    for(let attempt=0;attempt<(focus==='random'?80:60);attempt++){
      const nums=uniformSample(universe,7,rng),key=nums.join(',');
      if(used.has(key))continue;
      // Mesmo no modo aleatório, rejeita sobreposição de 6 dezenas equivalentes.
      const value=score(nums)+(focus==='random'?0:rng()*.001);
      if(value<Infinity&&(focus==='random'||value<bestScore)){best=nums;bestScore=value;if(focus==='random')break;}
    }
    if(!best)throw Error('Não foi possível compor bilhetes de 7 dezenas sem duplicações.');
    tickets.push({numbers:best});used.add(best.join(','));
    for(const n of best)appearances[n]++;
    for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)pairUses[best[a]*61+best[b]]++;
  }
  return tickets;
}

export function retrospectivePool(tickets:Ticket[],draws:Draw[]):PoolHistorical|null{
  const valid=[...draws].filter(d=>d.lottery==='megasena'&&d.numbers.length===6&&new Set(d.numbers).size===6)
    .sort((a,b)=>b.contest-a.contest).slice(0,500);
  if(valid.length===0)return null;
  let withQuadraOrMore=0,withQuinaOrMore=0,withSena=0,quadraTicketHits=0,quinaTicketHits=0,senaTicketHits=0;
  for(const draw of valid){const drawn=new Set(draw.numbers);let quadra=0,quina=0,sena=0;
    for(const t of tickets){let hits=0;for(const n of t.numbers)if(drawn.has(n))hits++;
      if(hits===4)quadra++;if(hits===5)quina++;if(hits===6)sena++;}
    if(quadra+quina+sena>0)withQuadraOrMore++;
    if(quina+sena>0)withQuinaOrMore++;
    if(sena>0)withSena++;
    quadraTicketHits+=quadra;quinaTicketHits+=quina;senaTicketHits+=sena;
  }
  return {draws:valid.length,firstContest:valid.at(-1)?.contest??null,lastContest:valid[0]?.contest??null,
    withQuadraOrMore,withQuinaOrMore,withSena,quadraTicketHits,quinaTicketHits,senaTicketHits,
    note:'Experimento retrospectivo com os bilhetes gerados agora aplicados a sorteios anteriores. Não é validação preditiva fora da amostra e não prova vantagem futura.'};
}

export function comparePoolStrategies(participants:number,perPersonBudget:number,format:PoolFormat,
  seed:number,draws:Draw[]=[]):PoolComparison{
  if(!Number.isInteger(seed))throw Error('Semente numérica inválida.');
  const plan=buildPoolPlan(participants,perPersonBudget,format);
  if(plan.equivalentGames<1)throw Error('Orçamento insuficiente para o conjunto escolhido.');
  const focuses:PoolFocus[]=['random','quadra','quina','sena','globalQuadra','globalQuina'];
  const candidates:PoolCandidate[]=focuses.map((focus,i)=>{
    const batchSeed=(seed+i*179424673) | 0;
    const optimizeFor=focus==='globalQuadra'?'quadra':focus==='globalQuina'?'quina':null;
    const baseline= format==='simple6'
      ?megaBatch(plan.equivalentGames,(optimizeFor??(focus==='random'?'sena':focus)) as DiversityGoal,focus==='random'?'random':'diversity',batchSeed)
      :megaSevenBatch(plan.purchasedBets,(optimizeFor??focus) as 'random'|'quadra'|'quina'|'sena',batchSeed);
    const optimized=optimizeFor?optimizePortfolio(baseline,optimizeFor,batchSeed):null;
    const tickets=optimized?.tickets??baseline;
    const equivalent=format==='simple6'?tickets:expandSeven(tickets);
    const coverage=analyzeMegaPortfolio(equivalent);
    return {focus,label:labels[focus],tickets,equivalent,coverage,
      historical:retrospectivePool(equivalent,draws),...(optimized?{optimization:optimized.trace}:{})};
  });
  const top=(key:'quadraOrBetter'|'quinaOrBetter'):PoolFocus=>{
    const ordered=[...candidates].sort((a,b)=>(b.coverage[key].probability??-1)-(a.coverage[key].probability??-1));
    return ordered[0].focus;
  };
  const science=auditScience(candidates,plan);
  return {plan,candidates,bestQuadra:top('quadraOrBetter'),bestQuina:top('quinaOrBetter'),science,sameSenaProbability:
    candidates.every(c=>c.coverage.sena.probability===plan.equivalentGames/MEGA_SPACE),referenceDraws:candidates[0].historical?.draws??0,
    disclaimer:'As seis abordagens têm a mesma probabilidade de Sena quando contêm a mesma quantidade de combinações de seis dezenas distintas. Quadra+ e quina+ são calculadas exatamente pela união dos resultados possíveis para cada carteira. Otimização combinatória é heurística, sem garantia de ótimo nem previsão. O desempenho em sorteios anteriores não prevê o próximo sorteio.'};
}
