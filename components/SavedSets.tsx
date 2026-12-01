'use client';
/** Meus jogos (extraído do Dashboard na 3.0) + sincronização entre aparelhos. */
import {useState} from 'react';
import {CircleDollarSign,Cloud,CloudOff,Copy,RefreshCw,Save,Target} from 'lucide-react';
import {RULES,type LotteryKey} from '@/lib/rules';
import type {SavedSet} from '@/lib/saved';
import {Empty,SectionHeading,StatCard,TicketView,downloadText,money} from './ui';
import type {useSavedSync} from './useSavedSync';

type Sync=ReturnType<typeof useSavedSync>;
function SyncPanel({sync}:{sync:Sync}){
  const [code,setCode]=useState('');const [copied,setCopied]=useState(false);const st=sync.state;
  return <div className="glass card mt-5"><div className="flex items-center gap-2 mb-2">{st.key?<Cloud size={18} className="text-emerald-300"/>:<CloudOff size={18} className="text-slate-400"/>}<div className="eyebrow">SINCRONIZAR ENTRE APARELHOS</div></div>
    {st.key?<>
      <p className="text-sm">Use este código no iPhone, no Android ou no computador para ver os mesmos jogos:</p>
      <div className="flex gap-2 items-center flex-wrap mt-2"><code className="text-base font-bold tracking-wider bg-[#102B1E] border border-[#386347] rounded-lg px-3 py-2">{st.key}</code>
        <button className="btn text-xs flex items-center gap-1" onClick={async()=>{try{await navigator.clipboard.writeText(st.key!);setCopied(true);setTimeout(()=>setCopied(false),1500)}catch{}}}><Copy size={14}/>{copied?'Copiado':'Copiar'}</button>
        <button className="btn text-xs flex items-center gap-1" onClick={()=>void sync.syncNow()}><RefreshCw size={14} className={st.status==='syncing'?'animate-spin':''}/>Sincronizar</button>
        <button className="btn text-xs" onClick={sync.disconnect}>Desconectar este aparelho</button></div>
      <div className={`text-xs mt-2 ${st.status==='error'?'text-rose-300':'muted'}`}>{st.status==='syncing'?'Sincronizando…':st.status==='error'?st.message:st.lastSync?`Sincronizado às ${st.lastSync.toLocaleTimeString('pt-BR')}`:''}</div>
      <p className="muted text-[11px] mt-2">Quem tiver o código vê e altera estes jogos: trate-o como uma senha. O servidor guarda apenas uma impressão digital (SHA-256) do código.</p>
    </>:<>
      <p className="text-sm muted">Hoje seus jogos ficam só neste navegador. Ative para acessá-los em qualquer aparelho, sem criar conta.</p>
      <div className="flex gap-2 flex-wrap mt-3"><button className="btn btn-primary text-xs" onClick={()=>sync.connect()}>Criar código de sincronização</button>
        <input className="field text-xs max-w-[260px]" placeholder="Já tenho: XXXX-XXXX-XXXX-XXXX-XXXX" value={code} onChange={e=>setCode(e.target.value)}/><button className="btn text-xs" onClick={()=>sync.connect(code)} disabled={!code.trim()}>Conectar</button></div>
      {st.status==='error'&&<div className="text-xs text-rose-300 mt-2">{st.message}</div>}
    </>}
  </div>;
}

export default function SavedSets({saved,setSaved,sync,onCheck}:{saved:SavedSet[];setSaved:(v:SavedSet[])=>void;sync:Sync;onCheck:(lottery:LotteryKey)=>void}){
  return <><SectionHeading eyebrow="ARQUIVO LOCAL" title="Meus conjuntos salvos" subtitle="Jogos salvos neste aparelho e, se você ativar, sincronizados com seus outros aparelhos." icon={Save}/><div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5"><StatCard icon={Save} label="CONJUNTOS" value={String(saved.length)} desc={sync.state.key?"Sincronizados entre aparelhos":"Armazenados neste navegador"}/><StatCard icon={Target} label="JOGOS SALVOS" value={String(saved.reduce((s,x)=>s+x.tickets.length,0))} desc="Não presumimos aposta efetiva"/><StatCard icon={CircleDollarSign} label="APOSTAS REGISTRADAS" value={money(saved.filter(x=>x.purchased).reduce((s,x)=>s+x.spent,0))} desc="Valor marcado voluntariamente"/></div>{!saved.length?<Empty title="Nenhum conjunto salvo" detail="Gere suas apostas e clique em Salvar jogos."/>:<div className="space-y-4">{saved.map(set=><div key={set.id} className="glass card"><div className="flex justify-between gap-4 flex-wrap items-center"><div><h3 className="font-extrabold text-lg">{set.name}</h3><div className="muted text-xs mt-1">{RULES[set.lottery].label} · {new Date(set.created).toLocaleString('pt-BR')} · {set.strategy}</div></div><div className="flex gap-2 flex-wrap"><button className="btn text-xs" onClick={()=>setSaved(saved.map(x=>x.id===set.id?{...x,purchased:!x.purchased,updatedAt:new Date().toISOString()}:x))}>{set.purchased?'✓ Aposta registrada':'Marcar como apostado'}</button><button className="btn text-xs" onClick={()=>{const txt=['jogo;modalidade;dezenas;complemento',...set.tickets.map((t,i)=>`${i+1};${RULES[set.lottery].label};${t.numbers.join(' ')};${t.extra||''}`)].join('\n');downloadText(`${set.name.replace(/[^\w-]+/g,'-')}.csv`,txt,'text/csv;');}}>CSV</button><button className="btn text-xs" onClick={()=>sync.remove(set.id)}>Excluir</button></div></div><div className="flex gap-3 mt-4 overflow-x-auto pb-2">{set.tickets.map((t,i)=><div key={i} className="min-w-[215px]"><TicketView ticket={t} ruleId={set.lottery} index={i}/></div>)}</div><div className="text-xs muted mt-3"><span>Concurso sugerido: {set.targetContest??'não registrado'} (confirme no bilhete). </span><button className="btn btn-secondary text-xs mt-2 sm:mt-0" onClick={()=>onCheck(set.lottery)}>Conferir números e premiação</button> Custo planejado: {money(set.spent)} · {set.purchased?'Declarado como apostado':'Não registrado como apostado'}</div></div>)}</div>}<SyncPanel sync={sync}/></>;
}
