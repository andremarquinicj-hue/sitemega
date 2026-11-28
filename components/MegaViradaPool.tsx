'use client';
import {useEffect,useMemo,useState} from 'react';
import {Download,Users,Target,BarChart3,ShieldCheck,AlertTriangle,FlaskConical,CheckCircle2} from 'lucide-react';
import type {PoolComparison,PoolCandidate,PoolFormat,PoolFocus} from '@/lib/mega-pool';
import type {Ticket} from '@/lib/rules';
import {buildPoolPlan} from '@/lib/mega-pool';

const money=(x:number)=>x.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const pc=(p:number|null)=>p===null?'Não calculado':`${(p*100).toLocaleString('pt-BR',{maximumFractionDigits:5,minimumFractionDigits:2})}%`;
const odds=(p:number|null)=>p===null||!p?'—':`1 em ${Math.round(1/p).toLocaleString('pt-BR')}`;
const leading=(n:number)=>String(n).padStart(2,'0');
const STORAGE='lottomind.portfolio-science.v2.3';

/** Todas as ações são simuladas: nenhuma compra ou bilhete é autenticado. */
export default function MegaViradaPool({onSaveSet}:{onSaveSet?:(entry:{name:string;tickets:Ticket[];cost:number;focus:PoolFocus;format:PoolFormat;contest:number|null})=>void}){
  const [participants,setParticipants]=useState(1);
  const [contribution,setContribution]=useState(60);
  const [scenario,setScenario]=useState<'weekly'|'virada'>('weekly');
  const [targetContest,setTargetContest]=useState('');
  const [objective,setObjective]=useState<'quadra'|'quina'|'sena'>('quadra');
  const [format,setFormat]=useState<PoolFormat>('simple6');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [result,setResult]=useState<PoolComparison|null>(null);
  const [chosen,setChosen]=useState<PoolFocus>('sena');
  const [saved,setSaved]=useState(false);
  const preview=useMemo(()=>{try{return buildPoolPlan(participants,contribution,format);}catch{return null;}},[participants,contribution,format]);
  const selected=result?.candidates.find(c=>c.focus===chosen)??null;
  const randomReference=result?.candidates.find(c=>c.focus==='random')??null;
  const difference=(p:number|null,reference:number|null)=>p===null||reference===null?'—':`${((p-reference)*100).toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3,signDisplay:'always'})} p.p. vs aleatório`; 
  useEffect(()=>{setResult(null);setSaved(false)},[participants,contribution,format]);
  useEffect(()=>{if(result?.science){setChosen(result.science.choices[objective].focus);setSaved(false)}},[objective,result]);
  const selectPreset=(preset:'weekly'|'virada')=>{setScenario(preset);setParticipants(preset==='weekly'?1:10);
    setContribution(preset==='weekly'?60:120);setFormat('simple6');setTargetContest(preset==='weekly'?'':'3100');
    setResult(null);setSaved(false);};
  const compare=async()=>{
    setError('');setBusy(true);setResult(null);
    try{
      const response=await fetch('/api/bolao',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({participants,contribution,format})});
      const json=await response.json();
      if(!response.ok)throw Error(json.error||'Erro ao calcular o bolão.');
      setResult(json as PoolComparison);setChosen((json as PoolComparison).science.choices[objective].focus);
    }catch(e){setError(e instanceof Error?e.message:'Erro de conexão');}finally{setBusy(false);}
  };
  function csvFor(candidate:PoolCandidate){
    if(!result)return;
    const rows=['recibo;aposta;dezenas;status'];
    candidate.tickets.forEach((ticket,i)=>{
      const receipt=result.plan.format==='official7'?Math.floor(i/10)+1:'Aposta simples';
      rows.push(`${receipt};${i+1};${ticket.numbers.map(leading).join('-')};SIMULAÇÃO NÃO APOSTADA`);
    });
    rows.push('',`Participantes;${result.plan.participants}`,`Contribuicao por pessoa;${result.plan.perPersonBudget}`,
      `Total calculado;${result.plan.stake}`,`Sobra;${result.plan.remainder}`,`Combinacoes simples distintas;${result.plan.equivalentGames}`,
      'ATENÇÃO: ESTE DOCUMENTO NÃO É BILHETE NEM COMPROVANTE DE APOSTA.');
    const data=new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(data),a=document.createElement('a');a.href=url;
    a.download=`lottomind-${scenario}-${result.plan.format}-${candidate.focus}.csv`;a.click();URL.revokeObjectURL(url);
  }
  function saveSimulation(){
    if(!selected||!result)return;
    try{if(targetContest&&!/^[1-9]\d*$/.test(targetContest)){setError('Informe um concurso válido ou deixe o campo vazio.');return;}
      localStorage.setItem(STORAGE,JSON.stringify({savedAt:new Date().toISOString(),
      contest:targetContest?Number(targetContest):null,purchased:false,participants,contribution,format,focus:chosen,
      tickets:selected.tickets,coverage:selected.coverage,receipts:result.plan.receipts}));
      onSaveSet?.({name:`${scenario==='weekly'?'Jogos semanais':'Bolão Mega da Virada'}${targetContest?' #'+targetContest:''} · ${selected.label}`,
        tickets:selected.tickets,cost:result.plan.stake,focus:chosen,format,contest:targetContest?Number(targetContest):null});setSaved(true);}
    catch{setError('Não foi possível salvar no navegador. Exporte o CSV para guardar os jogos.');}
  }
  return <section className="glass card space-y-5" aria-label="Laboratório científico de carteiras da Mega-Sena">
    <div className="flex gap-3 items-start"><div className="rounded-xl p-3 bg-amber-500/10 border border-amber-400/30"><Users className="text-amber-300"/></div>
      <div><div className="eyebrow gold-text">COBERTURA CERTIFICADA · LOTTO MIND AI 2.3</div><h3 className="text-xl sm:text-2xl font-extrabold mt-1">Laboratório científico · Mega-Sena</h3>
      <p className="muted text-sm mt-2">Compare seis formas de distribuir as apostas, do jogo semanal ao bolão familiar, incluindo métodos de otimização combinatória. As chances de pelo menos uma quadra e de pelo menos uma quina são calculadas pela cobertura combinatória <b>exata</b> dos jogos simulados, não por previsão de números.</p>
      {scenario==='virada'&&<p className="text-amber-200 text-xs mt-2">Especial Mega da Virada · confira prazo e concurso no site oficial da Caixa antes de apostar.</p>}</div></div>
    <div className="flex flex-wrap gap-2" aria-label="Escolha uma simulação">
      <button className={`btn text-sm ${scenario==='weekly'?'btn-primary':'btn-secondary'}`} onClick={()=>selectPreset('weekly')}>10 jogos semanais · R$ 60</button>
      <button className={`btn text-sm ${scenario==='virada'?'btn-primary':'btn-secondary'}`} onClick={()=>selectPreset('virada')}>Bolão familiar · 10 × R$ 120</button>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <label className="text-xs text-slate-200">Participantes<input type="number" className="field w-full mt-2" min="1" max="50" value={participants} onChange={e=>setParticipants(Number(e.target.value))}/></label>
      <label className="text-xs text-slate-200">Contribuição por pessoa (R$)<input type="number" className="field w-full mt-2" min="6" max="5000" step="1" value={contribution} onChange={e=>setContribution(Number(e.target.value))}/></label>
      <label className="text-xs text-slate-200">Forma de registrar as apostas<select className="field w-full mt-2" value={format} onChange={e=>setFormat(e.target.value as PoolFormat)}>
        <option value="simple6">Apostas simples de 6 dezenas (acordo familiar)</option><option value="official7">Bolão CAIXA · jogos de 7 dezenas</option></select></label>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="text-xs text-slate-200">Objetivo da comparação
        <select className="field w-full mt-2" value={objective} onChange={e=>setObjective(e.target.value as 'quadra'|'quina'|'sena')}>
          <option value="quadra">Maximizar a chance de pelo menos uma quadra</option>
          <option value="quina">Maximizar a chance de pelo menos uma quina</option>
          <option value="sena">Sena: combinações diferentes</option>
        </select>
      </label>
      <label className="text-xs text-slate-200">Concurso para conferência (opcional)
        <input className="field w-full mt-2" type="number" min="1" step="1" placeholder="Informe o concurso real" value={targetContest} onChange={e=>setTargetContest(e.target.value)}/>
      </label>
    </div>
    {preview&&<><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="radar-kpi"><div className="muted text-xs">Orçamento total</div><strong className="text-xl">{money(preview.budget)}</strong></div>
      <div className="radar-kpi"><div className="muted text-xs">Combinações simples distintas</div><strong className="text-xl text-amber-200">{preview.equivalentGames.toLocaleString('pt-BR')}</strong></div>
      <div className="radar-kpi"><div className="muted text-xs">Custo de apostas</div><strong className="text-xl">{money(preview.stake)}</strong></div>
      <div className="radar-kpi"><div className="muted text-xs">Saldo do grupo</div><strong className="text-xl">{money(preview.remainder)}</strong></div>
    </div><div className="note text-xs"><ShieldCheck className="inline mr-2 text-amber-200" size={15}/>{preview.explanation}</div>
      {preview.formalQuotaEligible&&<div className="rounded-xl border border-emerald-400/20 p-4 bg-emerald-500/5 text-sm">
        <b className="text-emerald-200">Planejamento de recibos oficiais com {participants} cotas por recibo:</b>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">{preview.receipts.map(r=><div className="rounded-lg border border-emerald-400/15 p-3" key={r.index}>
          <b>Recibo {r.index}</b><p className="muted text-xs mt-1">Apostas {r.from}–{r.to} · {r.bets} volantes de 7 dezenas</p>
          <p className="text-sm mt-1">{money(r.total)} · {money(r.perShare)}/cota</p></div>)}</div>
        <p className="muted text-xs mt-2">Cada familiar deve obter e conservar as cotas oficiais de todos os recibos, após confirmar a emissão com a lotérica.</p>
      </div>}
      <button className="btn btn-primary w-full flex justify-center gap-2" onClick={compare} disabled={busy||!preview.equivalentGames||preview.equivalentGames>500}>
        <BarChart3 size={18}/>{busy?'Calculando cobertura e comparações...':'Analisar estratégias e recomendar a melhor cobertura'}</button>
      <p className="muted text-xs">A versão atual compara até 500 combinações de seis dezenas por conjunto. Os resultados podem mudar ao gerar novamente, porque são usadas novas combinações aleatórias.</p></>}
    {error&&<div className="note warning-note text-sm flex gap-2 items-start"><AlertTriangle size={18}/>{error}</div>}
    {result&&<><div className="rounded-xl border border-amber-400/30 p-4 bg-amber-400/5 space-y-2" aria-label="Parecer científico do LottoMind AI">
      <div className="eyebrow gold-text">PARECER MATEMÁTICO · OBJETIVO: {objective.toUpperCase()}</div>
      <h4 className="font-bold text-lg">{result.science.optimumCertified?'Cobertura ótima certificada para até 10 jogos':'Melhor cobertura entre as seis carteiras comparadas'}</h4>
      <p className="text-sm">Recomendação: <b>{result.science.choices[objective].label}</b>. Chance de {objective==='sena'?'Sena':objective==='quadra'?'quadra ou melhor':'quina ou melhor'}: <b>{pc(result.science.choices[objective].chance)}</b>.</p>
      <p className="muted text-xs">{result.science.optimumReason}</p>
      <p className="text-xs text-amber-200">{result.science.riskNote}</p>
      <p className="muted text-xs">{result.science.fairnessNote}</p>
    </div><div className="border-t border-emerald-300/20 pt-5"><h4 className="font-bold text-lg">Quais conjuntos cobrem mais resultados?</h4>
      <p className="muted text-xs mt-2">Mesmo valor apostado, mesma chance de Sena. Quadra+ inclui quadra, quina e Sena; quina+ inclui quina e Sena. Percentuais auditados por união exata dos resultados premiáveis para cada carteira. Os modos de pesquisa combinatória utilizam busca local inspirada em covering designs, sem prever dezenas futuras.</p>
      <div className="overflow-x-auto mt-4"><table className="data-table"><thead><tr><th>Estratégia</th><th>Quadra ou mais</th><th>Quina ou mais</th><th>Sena</th><th>Selecionar</th></tr></thead><tbody>
        {result.candidates.map(c=><tr key={c.focus}><td>{c.label}</td>
          <td><b>{pc(c.coverage.quadraOrBetter.probability)}</b><span className="block muted text-xs">{odds(c.coverage.quadraOrBetter.probability)}</span>{randomReference&&<span className="block text-emerald-200 text-xs">{difference(c.coverage.quadraOrBetter.probability,randomReference.coverage.quadraOrBetter.probability)}</span>}{c.optimization&&<span className="block text-amber-200 text-xs">Otimizada por busca local</span>}</td>
          <td><b>{pc(c.coverage.quinaOrBetter.probability)}</b><span className="block muted text-xs">{odds(c.coverage.quinaOrBetter.probability)}</span></td>
          <td>{pc(c.coverage.sena.probability)}</td>
          <td><button className={`btn text-xs ${chosen===c.focus?'btn-primary':'btn-secondary'}`} onClick={()=>{setChosen(c.focus);setSaved(false)}}>{chosen===c.focus?'Escolhido':'Ver jogos'}</button></td></tr>)}</tbody></table></div>
      <div className="note mt-3 text-sm"><Target size={16} className="inline mr-2 text-amber-200"/>
        <b>Maior cobertura de quadra+ neste cálculo:</b> {result.candidates.find(c=>c.focus===result.bestQuadra)?.label}.
        <b> Maior cobertura de quina+:</b> {result.candidates.find(c=>c.focus===result.bestQuina)?.label}. Isso <b>não</b> prevê o concurso 3100.</div></div>
      <div className="border-t border-emerald-300/20 pt-5"><div className="flex gap-2 items-center"><FlaskConical size={18} className="text-amber-300"/><h4 className="font-bold text-lg">Diagnóstico retrospectivo · 500 concursos</h4></div>
        <p className="muted text-xs mt-2">Confronto descritivo dos jogos gerados agora com concursos anteriores do Neon. NÃO é validação prospectiva nem evidência de previsibilidade.</p>
        {result.referenceDraws>0?<div className="overflow-x-auto mt-3"><table className="data-table"><thead><tr><th>Estratégia</th><th>Concursos conferidos</th><th>Ao menos uma quadra+</th><th>Ao menos uma quina+</th></tr></thead><tbody>
          {result.candidates.map(c=><tr key={c.focus}><td>{c.label}</td><td>{c.historical?.draws??0}</td><td>{c.historical?.withQuadraOrMore??0}</td><td>{c.historical?.withQuinaOrMore??0}</td></tr>)}
        </tbody></table></div>:<div className="note warning-note text-xs mt-3">Histórico do Neon indisponível. Os cálculos exatos de probabilidade acima continuam válidos.</div>}
      </div>
      {selected&&<div className="border-t border-emerald-300/20 pt-5"><h4 className="font-bold text-lg">{selected.label} · {selected.tickets.length} apostas</h4>
        {selected.optimization&&<p className="note text-xs mt-3">Pesquisa internacional · recozimento simulado com múltiplas inicializações: {selected.optimization.steps} tentativas por reinício, {selected.optimization.restarts} reinícios e {selected.optimization.acceptedMoves} mudanças aceitas. Penalidade estrutural: {selected.optimization.startingPenalty.toLocaleString('pt-BR')} → {selected.optimization.finalPenalty.toLocaleString('pt-BR')}. A redução é heurística; somente a cobertura exata exibida acima mede chances matemáticas.</p>}
        <p className="muted text-xs mt-2">{selected.equivalent.length} combinações de seis dezenas. Mostrando até 40 volantes; a exportação contém todos.</p>
        <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 mt-3">
          {selected.tickets.slice(0,40).map((t,i)=><div key={i} className="rounded-lg border border-emerald-500/20 bg-[#102b1e] p-3">
            <div className="muted text-xs mb-2">{format==='official7'?`Recibo ${Math.floor(i/10)+1} · `:''}Jogo {String(i+1).padStart(3,'0')}</div>
            <div className="flex gap-1 flex-wrap">{t.numbers.map(n=><span className="numberball tiny" key={n}>{leading(n)}</span>)}</div></div>)}
        </div>
        <div className="flex flex-wrap gap-2 mt-4"><button className="btn btn-primary flex gap-2 items-center" onClick={()=>csvFor(selected)}><Download size={16}/>Baixar todos os jogos em CSV</button>
          <button className="btn btn-secondary flex gap-2 items-center" onClick={saveSimulation}><CheckCircle2 size={16}/>{saved?'Simulação salva':'Salvar simulação no celular'}</button></div>
        <p className="muted text-xs mt-2">O conjunto salvo aparece em Meus jogos, mas a conferência automática exige informar o concurso correto. O CSV é apenas uma lista de sugestões. Somente o registro na Caixa constitui aposta válida; o site não recebe pagamentos nem emite comprovantes.</p>
      </div>}
      <div className="note text-xs"><ShieldCheck className="inline text-amber-200 mr-2" size={16}/>{result.disclaimer} Aceite apenas um orçamento que todas as pessoas possam perder sem prejuízo financeiro.</div>
    </>}
  </section>;
}
