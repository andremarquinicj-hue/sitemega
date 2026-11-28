/**
 * Pesquisa combinatória: busca local com recozimento simulado sobre carteiras
 * de apostas simples da Mega-Sena (6/60), ou volantes de 7 dezenas.
 *
 * Otimiza a DIVERSIDADE da cobertura de pares/trios/quadras por um objetivo
 * substituto barato de calcular. NÃO prediz números, nem certifica ótimo global.
 * A probabilidade exata de 4+/5+/6 deve sempre ser recalculada usando
 * analyzeMegaPortfolio em v2-coverage.ts antes de mostrar ao usuário.
 */
import {seeded} from './math';
import type {Ticket} from './rules';

export type GlobalObjective='quadra'|'quina';
export type OptimizationTrace={objective:GlobalObjective;method:'multistart-annealing';seed:number;
  steps:number;restarts:number;startingPenalty:number;finalPenalty:number;acceptedMoves:number;
  improved:boolean;note:string};
export type OptimizedPortfolio={tickets:Ticket[];trace:OptimizationTrace};
const BASE=61;
const POW2=BASE*BASE,POW3=POW2*BASE;
const weight:Record<GlobalObjective,{pair:number;triple:number;quartet:number;balance:number}>={
  quadra:{pair:9,triple:20,quartet:80,balance:3},
  quina:{pair:2,triple:15,quartet:125,balance:2}
};

type Features={numbers:number[];pairs:number[];triples:number[];quartets:number[]};
function features(numbers:number[]):Features{
  const pairs:number[]=[],triples:number[]=[],quartets:number[]=[];
  for(let a=0;a<numbers.length;a++)for(let b=a+1;b<numbers.length;b++){
    pairs.push(numbers[a]*BASE+numbers[b]);
    for(let c=b+1;c<numbers.length;c++){
      triples.push(numbers[a]*POW2+numbers[b]*BASE+numbers[c]);
      for(let d=c+1;d<numbers.length;d++)quartets.push(numbers[a]*POW3+numbers[b]*POW2+numbers[c]*BASE+numbers[d]);
    }
  }
  return {numbers,pairs,triples,quartets};
}
function validTicket(t:Ticket,n:number):number[]{
  if(!t||t.numbers?.length!==n)throw Error('A carteira deve conter apenas volantes da mesma modalidade.');
  const a=[...t.numbers].sort((x,y)=>x-y);
  if(a.some(x=>!Number.isInteger(x)||x<1||x>60)||new Set(a).size!==a.length)throw Error('Volante inválido.');
  return a;
}
function ticketKey(n:number[]){return n.join(',');}
function conflictsSeven(newTicket:number[],existing:number[][],replaced:number):boolean{
  for(let i=0;i<existing.length;i++){
    if(i===replaced)continue;
    let intersection=0;for(const n of newTicket)if(existing[i].includes(n))intersection++;
    if(intersection>=6)return true; // impedir sextetos simples equivalentes repetidos
  }
  return false;
}

class State{
  tickets:number[][];
  feats:Features[];
  keys:Set<string>;
  pairCounts=new Uint16Array(61*61);
  tripleCounts=new Uint16Array(61*61*61);
  quartetCounts=new Map<number,number>();
  freq=new Uint16Array(61);
  energy=0;
  private target:number;
  private w:{pair:number;triple:number;quartet:number;balance:number};
  constructor(initial:number[][],objective:GlobalObjective){
    this.tickets=initial.map(x=>[...x]);
    this.feats=this.tickets.map(features);
    this.keys=new Set(this.tickets.map(ticketKey));
    if(this.keys.size!==this.tickets.length)throw Error('A carteira original contém apostas repetidas.');
    this.target=this.tickets.length*this.tickets[0].length/60;
    this.w=weight[objective];
    // Referência de variância em contagem zero: sem isso a energia teria
    // um deslocamento negativo constante (a comparação funcionaria, a UI não).
    this.energy=60*this.w.balance*this.target*this.target;
    for(const f of this.feats)this.apply(f,1);
  }
  private subsets(list:number[],map:Uint16Array|Map<number,number>,weight:number,change:1|-1){
    for(const key of list){
      const prev=map instanceof Map?(map.get(key)??0):map[key];
      const next=prev+change;
      if(next<0)throw Error('Contagem inconsistente na otimização.');
      // Δ(C(n,2)) para adição é n; para remoção é -(n-1).
      this.energy+=weight*(change===1?prev:-(prev-1));
      if(map instanceof Map){if(next===0)map.delete(key);else map.set(key,next);}
      else map[key]=next;
    }
  }
  apply(f:Features,change:1|-1){
    for(const number of f.numbers){
      const old=this.freq[number],fresh=old+change;
      if(fresh<0)throw Error('Frequência inválida.');
      this.energy+=this.w.balance*((fresh-this.target)**2-(old-this.target)**2);
      this.freq[number]=fresh;
    }
    this.subsets(f.pairs,this.pairCounts,this.w.pair,change);
    this.subsets(f.triples,this.tripleCounts,this.w.triple,change);
    this.subsets(f.quartets,this.quartetCounts,this.w.quartet,change);
  }
}

/**
 * Máximo de 500 jogos de 6 dezenas ou 70 volantes de 7 dezenas.
 * Não depende do histórico: resultados de sorteios passados NÃO entram no motor.
 * A mesma semente sempre produz o mesmo resultado.
 */
export function optimizePortfolio(initial:Ticket[],objective:GlobalObjective,seed:number,
  options:{steps?:number;restarts?:number}={}):OptimizedPortfolio{
  if(!Array.isArray(initial)||initial.length<1||initial.length>500)throw Error('Quantidade de apostas fora dos limites.');
  if(!Number.isInteger(seed))throw Error('Semente inválida.');
  const pick=initial[0].numbers.length;
  if(pick!==6&&pick!==7)throw Error('Somente bilhetes de 6 ou 7 dezenas da Mega-Sena.');
  if(pick===7&&initial.length>70)throw Error('Máximo de 70 volantes de 7 dezenas.');
  if(objective!=='quadra'&&objective!=='quina')throw Error('Objetivo inválido.');
  const base=initial.map(t=>validTicket(t,pick));
  if(pick===7){for(let i=0;i<base.length;i++)if(conflictsSeven(base[i],base,i))throw Error('Há combinações simples duplicadas entre volantes de 7 dezenas.');}
  if(new Set(base.map(ticketKey)).size!==base.length)throw Error('Apostas repetidas.');
  const steps=Math.max(1,Math.min(10000,Math.floor(options.steps??Math.min(2400,Math.max(450,initial.length*10)))));
  const restarts=Math.max(1,Math.min(4,Math.floor(options.restarts??2)));
  const original=new State(base,objective),startingPenalty=original.energy;
  let globalBest=base.map(ns=>[...ns]),globalPenalty=startingPenalty,totalAccepted=0;
  for(let restart=0;restart<restarts;restart++){
    const rng=seeded((seed^(0x45d9f3b*(restart+1)))|1);
    const state=new State(restart===0?base:globalBest,objective);
    for(let iteration=0;iteration<steps;iteration++){
      const index=Math.floor(rng()*state.tickets.length),old=state.tickets[index];
      const position=Math.floor(rng()*pick),newNumber=1+Math.floor(rng()*60);
      if(old.includes(newNumber))continue;
      const proposed=[...old];proposed[position]=newNumber;proposed.sort((a,b)=>a-b);
      const oldKey=ticketKey(old),newKey=ticketKey(proposed);
      if(state.keys.has(newKey)||pick===7&&conflictsSeven(proposed,state.tickets,index))continue;
      const oldF=state.feats[index],newF=features(proposed),before=state.energy;
      state.apply(oldF,-1);state.apply(newF,1);
      const delta=state.energy-before;
      const fraction=iteration/steps;
      const temperature= Math.max(.22,16*Math.pow(.018,fraction));
      const accept=delta<=0||rng()<Math.exp(-delta/temperature);
      if(accept){
        state.keys.delete(oldKey);state.keys.add(newKey);
        state.tickets[index]=proposed;state.feats[index]=newF;totalAccepted++;
        if(state.energy+1e-7<globalPenalty){globalPenalty=state.energy;globalBest=state.tickets.map(ns=>[...ns]);}
      }else{state.apply(newF,-1);state.apply(oldF,1);}
    }
  }
  return {tickets:globalBest.map(numbers=>({numbers})),trace:{objective,method:'multistart-annealing',seed,
    steps,restarts,startingPenalty:+startingPenalty.toFixed(5),finalPenalty:+globalPenalty.toFixed(5),
    acceptedMoves:totalAccepted,improved:globalPenalty+1e-7<startingPenalty,
    note:'Busca local com múltiplos reinícios e recozimento simulado; pontuação baseada em sobreposição de pares, trios e quartetos. A pontuação NÃO é probabilidade. Não prova ótimo global nem previsão. Compare probabilidades conjuntas exatas após gerar.'}};
}
