'use client';
/** Página inicial 3.0: próximo concurso, último resultado, sugestão do sistema e destaques. */
import {useEffect,useMemo,useState} from 'react';
import {Atom,BarChart3,CalendarClock,Check,Copy,Database,RefreshCw,Save,Search,Shuffle,Sparkles,Target,Trophy,Users} from 'lucide-react';
import {ResponsiveContainer,BarChart,Bar,CartesianGrid,XAxis,YAxis,Tooltip} from 'recharts';
import {RULES,type Draw,type LotteryKey,type Ticket} from '@/lib/rules';
import type {StatisticalReport} from '@/lib/statistics';
import type {DrawWindow} from '@/lib/draw-window';
import {distribution,jackpotProbability,stats} from '@/lib/math';
import {postDrawInsights} from '@/lib/insights';
import {contestSuggestion} from '@/lib/v3/suggestion';
import {Ball,Empty,fmt,money} from './ui';

type Props={lottery:LotteryKey;draws:Draw[];status:'online'|'cached'|'unavailable'|undefined;loading:boolean;
  historyStats:{report:StatisticalReport;origin:string}|null;window:DrawWindow;checking:boolean;lastCheck:Date|null;
  go:(section:'science3'|'generator'|'prizes'|'saved'|'analysis'|'lab2')=>void;onRefresh:()=>void;
  onSave:(entry:{name:string;tickets:Ticket[];cost:number;targetContest:number|null;strategy:string})=>void};

function countdown(target:Date,now:Date){const ms=target.getTime()-now.getTime();if(ms<=0)return null;
  const d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24,m=Math.floor(ms/6e4)%60;return d?`${d}d ${h}h ${m}min`:h?`${h}h ${m}min`:`${m} min`;}

export default function HomeOverview({lottery,draws,status,loading,historyStats,window:win,checking,lastCheck,go,onRefresh,onSave}:Props){
  const rule=RULES[lottery],latest=draws[0];
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const t=setInterval(()=>setNow(new Date()),30_000);return ()=>clearInterval(t)},[]);
  const [variant,setVariant]=useState(0);const [showAll,setShowAll]=useState(false);const [copied,setCopied]=useState(false);const [savedOk,setSavedOk]=useState(false);
  const [historySearch,setHistorySearch]=useState('');
  useEffect(()=>{setVariant(0);setShowAll(false)},[lottery,latest?.contest]);
  const nextContest=latest?latest.contest+1:null;
  const suggestion=useMemo(()=>nextContest?contestSuggestion(lottery,nextContest,variant):null,[lottery,nextContest,variant]);
  const recentRows=historyStats?.report.windows['100']?.rows??stats(draws,rule,Math.min(100,draws.length));
  const allRows=historyStats?.report.windows.all.rows??stats(draws,rule,draws.length);
  const window100=historyStats?.report.windows['100']?.observed??Math.min(100,draws.length);
  const hot=[...recentRows].sort((a,b)=>b.recent-a.recent||a.number-b.number).slice(0,6);
  const overdue=[...allRows].sort((a,b)=>b.delay-a.delay||a.number-b.number).slice(0,6);
  const freq12=[...recentRows].sort((a,b)=>b.recent-a.recent).slice(0,12).map(x=>({name:String(x.number).padStart(2,'0'),count:x.recent}));
  const parity=historyStats?.report.windows.all.distribution??distribution(draws,rule);
  const insights=useMemo(()=>postDrawInsights(draws,rule),[draws,rule]);
  const filtered=draws.filter(d=>!historySearch||String(d.contest).includes(historySearch)||d.date.includes(historySearch)).slice(0,25);
  const drawAt=win.drawAt?new Date(win.drawAt):null,left=drawAt?countdown(drawAt,now):null;
  const report=historyStats?.report;
  const missing=report?.missingFromContest1??0;
  const tickets:number[][]=suggestion?(showAll?suggestion.coverage:[suggestion.main]):[];
  const isColumns=rule.extra==='columns';
  const copy=async()=>{try{await navigator.clipboard.writeText(tickets.map(t=>t.map(n=>String(n).padStart(2,'0')).join(' ')).join('\n'));setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{}};
  const save=()=>{if(!suggestion)return;const list=showAll?suggestion.coverage:[suggestion.main];
    onSave({name:`Sugestão LottoMind · concurso ${suggestion.contest}${showAll?' · 10 jogos':''}`,tickets:list.map(numbers=>isColumns?{numbers,columns:numbers.map(n=>[n])}:{numbers}),cost:list.length*rule.basePrice,targetContest:suggestion.contest,strategy:showAll?'Sugestão 3.0 · cobertura máxima (10 jogos)':'Sugestão 3.0 · jogo do dia'});
    setSavedOk(true);setTimeout(()=>setSavedOk(false),1800);};

  return <div className="space-y-5">
    {/* 1 · Próximo concurso + último resultado */}
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.25fr] gap-5">
      <div className="glass card hero-card">
        <div className="flex justify-between items-start gap-3"><div><div className="eyebrow gold-text">PRÓXIMO CONCURSO</div><div className="text-3xl font-black mt-1">{nextContest?`#${fmt(nextContest)}`:'—'}</div></div><CalendarClock className="text-amber-300" size={24}/></div>
        {drawAt&&<div className="mt-2 text-sm">{drawAt.toLocaleString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</div>}
        {latest?.prizeEstimate!=null&&<div className="mt-4"><div className="eyebrow">PRÊMIO ESTIMADO</div><div className="text-2xl font-extrabold gold-text">{money(latest.prizeEstimate)}</div></div>}
        <div className="mt-4">{win.awaiting
          ?<div className="awaiting-badge"><span className="pulse-dot"/>Sorteio realizado{drawAt?` às ${drawAt.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:''}. Buscando o resultado a cada {win.pollMs<=60_000?'1 minuto':`${Math.round(win.pollMs/60_000)} minutos`}…</div>
          :left?<div className="text-sm"><span className="muted">Faltam </span><b>{left}</b></div>:null}</div>
        <div className="flex gap-2 mt-4 flex-wrap items-center"><button className="btn text-xs flex items-center gap-1.5" onClick={onRefresh} disabled={checking}><RefreshCw size={14} className={checking?'animate-spin':''}/>{checking?'Verificando…':'Verificar agora'}</button>{lastCheck&&<span className="muted text-[11px]">Última verificação {lastCheck.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>}</div>
      </div>
      <div className="glass card">
        <div className="flex items-center justify-between mb-4"><div><div className="eyebrow">ÚLTIMO RESULTADO</div><h3 className="text-xl font-extrabold mt-1">{rule.label} {latest?`· #${latest.contest}`:''}</h3></div><div className="text-xs muted">{latest?new Date(`${latest.date}T12:00:00`).toLocaleDateString('pt-BR'):''}</div></div>
        {loading&&!latest?<div className="animate-pulse muted text-sm">Consultando resultados…</div>:latest?<>
          <div className="flex gap-2 flex-wrap">{latest.numbers.map((n,i)=><Ball key={i} n={n} active/>)}</div>
          {latest.secondNumbers&&<div className="mt-3"><div className="eyebrow mb-2">SEGUNDO SORTEIO</div><div className="flex gap-2 flex-wrap">{latest.secondNumbers.map((n,i)=><Ball key={i} n={n}/>)}</div></div>}
          {latest.extra&&<p className="text-xs text-aqua mt-3">{rule.extra==='month'?'Mês da Sorte':'Time do Coração'}: {latest.extra}</p>}
          {latest.payouts.length>0&&<div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">{latest.payouts.slice(0,3).map(p=><div key={p.tier} className="rounded-lg border border-[#386347] p-2"><div className="eyebrow">{p.description||`Faixa ${p.tier}`}</div><div className="text-sm font-bold mt-1">{p.winners?`${fmt(p.winners)} ganhador(es)`:'Acumulou'}</div>{p.winners>0&&<div className="text-[11px] muted">{money(p.value)}</div>}</div>)}</div>}
          <div className="flex gap-2 mt-4 flex-wrap"><span className={`text-[11px] rounded-full px-3 py-1.5 ${status==='online'?'text-aqua bg-teal-500/10':'bg-amber-500/10 text-amber-300'}`}>{status==='online'?(latest.source.startsWith('CAIXA')?'Dados da Caixa':'Fonte alternativa'):'Cache'}</span><button className="btn btn-secondary text-xs" onClick={()=>go('prizes')}><Trophy size={14} className="inline mr-1"/>Conferir meus jogos</button></div>
        </>:<Empty title="Sem resultado disponível" detail="A fonte não respondeu. Toque em Verificar agora."/>}
      </div>
    </div>

    {/* 2 · Sugestão do sistema */}
    {suggestion&&<div className="glass card suggestion-card">
      <div className="flex justify-between items-start gap-3 flex-wrap"><div><div className="eyebrow gold-text flex items-center gap-1.5"><Sparkles size={14}/>SUGESTÃO LOTTOMIND · CONCURSO #{fmt(suggestion.contest)}</div>
        <h3 className="text-lg font-extrabold mt-1">{showAll?'10 jogos de cobertura máxima':'Jogo sugerido para o próximo sorteio'}</h3></div>
        {lottery==='megasena'&&<div className="flex rounded-lg border border-[#386347] overflow-hidden text-xs">{[false,true].map(v=><button key={String(v)} className={`px-3 py-2 ${showAll===v?'bg-emerald-500/20 text-emerald-200 font-bold':''}`} onClick={()=>setShowAll(v)}>{v?'10 jogos':'1 jogo'}</button>)}</div>}
      </div>
      <div className={`mt-4 ${showAll?'grid grid-cols-1 sm:grid-cols-2 gap-2':''}`}>{tickets.map((t,i)=><div key={i} className={showAll?'rounded-lg border border-[#386347] p-2 flex items-center gap-2':'flex gap-2 flex-wrap'}>{showAll&&<span className="eyebrow w-6">{i+1}</span>}<div className="flex gap-1.5 flex-wrap">{t.map((n,j)=><Ball key={j} n={n} small={showAll} active={!showAll}/>)}</div></div>)}</div>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 mt-4 items-end">
        <div className="text-xs muted leading-relaxed">{showAll&&suggestion.quadraPlusCoverage!==null
          ?<>Custo {money(10*rule.basePrice)} · chance de pelo menos um prêmio (quadra ou melhor): <b className="text-emerald-200">{(suggestion.quadraPlusCoverage*100).toLocaleString('pt-BR',{maximumFractionDigits:4})}%</b>, a maior possível com 10 jogos (nenhum par de dezenas se repete). Sena: 1 em 5.006.386.</>
          :<>Chance de Sena deste jogo: <b>1 em {fmt(Math.round(1/jackpotProbability(rule)))}</b>, igual à de qualquer outro. A sugestão muda a cada concurso e pode ser reproduzida (semente {suggestion.seed>>>0}).</>}
          <div className="mt-1">Cada dezena tem a mesma chance de sair ({rule.extra==='columns'?'10% por coluna':`${fmt(100*rule.draw/(rule.max-rule.min+1))}%`}); o sistema escolhe jogos que <b>não se repetem entre si</b>, não “números da sorte”.</div></div>
        <div className="flex gap-2 flex-wrap"><button className="btn text-xs flex items-center gap-1.5" onClick={()=>setVariant(v=>v+1)}><Shuffle size={14}/>Outra</button><button className="btn text-xs flex items-center gap-1.5" onClick={copy}>{copied?<Check size={14}/>:<Copy size={14}/>}{copied?'Copiado':'Copiar'}</button><button className="btn btn-primary text-xs flex items-center gap-1.5" onClick={save}>{savedOk?<Check size={14}/>:<Save size={14}/>}{savedOk?'Salvo':'Salvar'}</button></div>
      </div>
    </div>}

    {/* 3 · Destaques estatísticos (curiosidade) */}
    {!isColumns&&draws.length>0&&<div className="glass card">
      <div className="flex justify-between items-start gap-3 flex-wrap mb-4"><div><div className="eyebrow">DEZENAS EM DESTAQUE · CURIOSIDADE</div><h3 className="text-lg font-extrabold mt-1">O que mais saiu e o que está sumido</h3></div><button className="text-xs text-emerald-300" onClick={()=>go('analysis')}>Análise completa →</button></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><div className="text-xs font-bold mb-2">Mais sorteadas nos últimos {window100} concursos</div><div className="flex gap-2 flex-wrap">{hot.map(x=><div key={x.number} className="text-center"><Ball n={x.number}/><div className="text-[10px] muted mt-1">{x.recent}×</div></div>)}</div><div className="text-[11px] muted mt-2">Esperado por dezena: {fmt(window100*rule.draw/(rule.max-rule.min+1))}×</div></div>
        <div><div className="text-xs font-bold mb-2">Há mais tempo sem sair</div><div className="flex gap-2 flex-wrap">{overdue.map(x=><div key={x.number} className="text-center"><Ball n={x.number}/><div className="text-[10px] muted mt-1">{x.delay} conc.</div></div>)}</div><div className="text-[11px] muted mt-2">Atraso não “carrega” chance: o sorteio não tem memória.</div></div>
      </div>
      <p className="note text-xs mt-4">Isto descreve o passado. Nos testes do LottoMind 3.0, apostar nas mais sorteadas ou nas atrasadas acertou o mesmo que o acaso fora da amostra.</p>
    </div>}

    {/* 4 · Atalhos */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{([['science3','Otimizador 3.0','Probabilidades exatas',Atom],['lab2','Bolão da Virada','10 cotistas, R$ 1.200',Users],['generator','Gerador','Filtros e orçamento',Target],['saved','Meus jogos','Salvos e sincronizados',Save]] as const).map(([id,title,desc,Icon])=>
      <button key={id} className="glass card text-left hover:border-emerald-400/40 transition" onClick={()=>go(id)}><Icon size={18} className="text-emerald-300"/><div className="font-bold mt-2 text-sm">{title}</div><div className="muted text-[11px]">{desc}</div></button>)}</div>

    {/* 5 · Qualidade dos dados */}
    <div className="glass card flex flex-wrap gap-x-8 gap-y-3 items-center text-sm"><Database size={18} className="text-emerald-300"/>
      <div><span className="muted text-xs">Histórico analisado</span><div className="font-bold">{fmt(report?.historicalDraws??draws.length)} concursos {report?.lastContest?`(até #${report.lastContest})`:''}</div></div>
      <div><span className="muted text-xs">Completo desde o #1?</span><div className={`font-bold ${missing?'text-amber-300':'text-emerald-300'}`}>{report?(missing?`Faltam ${fmt(missing)}`:'Sim'):'—'}</div></div>
      <div><span className="muted text-xs">Origem</span><div className="font-bold">{historyStats?.origin==='postgresql'?'Neon (PostgreSQL)':'Amostra recente'}</div></div>
      <div><span className="muted text-xs">Aposta mínima</span><div className="font-bold">{money(rule.basePrice)}</div></div>
    </div>

    {/* 6 · Gráficos */}
    {draws.length>0&&!isColumns&&<div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <div className="glass card"><div className="eyebrow mb-1">FREQUÊNCIA · ÚLTIMOS {window100}</div><div className="h-56 mt-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={freq12}><CartesianGrid stroke="#294C3D" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fill:'#B3C6B5',fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:'#B3C6B5',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#0A241C',border:'1px solid #40684D',borderRadius:10}}/><Bar dataKey="count" name="Vezes" fill="#D3AB4B" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></div>
      <div className="glass card"><div className="eyebrow mb-1">PARES POR CONCURSO · HISTÓRICO</div><div className="h-56 mt-3"><ResponsiveContainer width="100%" height="100%"><BarChart data={parity.slice(0,13)} layout="vertical"><CartesianGrid stroke="#294C3D" strokeDasharray="3 3" horizontal={false}/><XAxis type="number" tick={{fill:'#B3C6B5',fontSize:11}}/><YAxis width={67} type="category" dataKey="label" tick={{fill:'#B3C6B5',fontSize:11}}/><Tooltip contentStyle={{background:'#0A241C',border:'1px solid #40684D',borderRadius:10}}/><Bar dataKey="value" name="Concursos" fill="#38CE91" radius={[0,4,4,0]}/></BarChart></ResponsiveContainer></div></div>
    </div>}

    {insights.length>0&&<div className="glass card"><div className="flex items-start justify-between gap-3 mb-4"><div><div className="eyebrow gold-text">LEITURA AUTOMÁTICA DO ÚLTIMO SORTEIO</div><h3 className="text-xl font-bold mt-1">O que mudou após o concurso {latest?.contest}?</h3></div><BarChart3 size={22} className="text-emerald-300"/></div><div className="grid grid-cols-1 md:grid-cols-3 gap-3">{insights.map((item,i)=><div key={i} className="insight-card"><div className="text-sm font-bold">{item.title}</div><div className="text-emerald-300 text-sm mt-2">{item.recent}</div><div className="muted text-xs mt-2">{item.reference}</div><p className="muted text-xs mt-3">{item.interpretation}</p></div>)}</div></div>}

    <div className="glass card"><div className="flex items-center justify-between gap-3 flex-wrap mb-4"><div><div className="eyebrow">BASE DE RESULTADOS</div><h3 className="text-lg font-bold mt-1">Histórico consultável</h3></div><div className="relative"><Search size={15} className="absolute left-3 top-3.5 text-slate-400"/><input className="field pl-9" placeholder="Concurso ou data (AAAA-MM-DD)" value={historySearch} onChange={e=>setHistorySearch(e.target.value)}/></div></div><div className="overflow-x-auto max-h-96"><table className="data-table"><thead><tr><th>Concurso</th><th>Data</th><th>Dezenas sorteadas</th></tr></thead><tbody>{filtered.map(d=><tr key={d.contest}><td className="font-bold">#{d.contest}</td><td>{new Date(`${d.date}T12:00:00`).toLocaleDateString('pt-BR')}</td><td><div className="flex flex-wrap gap-1.5">{d.numbers.map((n,i)=><Ball key={i} n={n} small/>)}</div>{d.secondNumbers&&<p className="text-[11px] muted mt-1">Segundo sorteio: {d.secondNumbers.map(n=>String(n).padStart(2,'0')).join(' · ')}</p>}</td></tr>)}</tbody></table></div><p className="muted text-xs mt-3">Até 25 resultados filtrados entre {fmt(draws.length)} carregados.</p></div>
  </div>;
}
