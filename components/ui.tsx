'use client';
/** Componentes visuais compartilhados (extraídos do Dashboard na 3.0). */
import {AlertCircle,type LucideIcon} from 'lucide-react';
import {RULES,type LotteryKey,type Ticket} from '@/lib/rules';
export const money=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const fmt=(n:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(n);
export const parseNums=(v:string)=>v.trim()?v.split(/[\s,;]+/).filter(Boolean).map(Number):[];
export function Ball({n,small=false,active=false}:{n:number;small?:boolean;active?:boolean}){return <span className={`numberball ${small?'tiny':''} ${active?'lit':''}`}>{String(n).padStart(2,'0')}</span>}
export function StatCard({icon:Icon,label,value,desc}:{icon:LucideIcon;label:string;value:string;desc:string}){return <div className="glass card min-w-0"><div className="flex justify-between items-center"><span className="eyebrow">{label}</span><Icon size={17} className="text-emerald-300"/></div><div className="text-2xl font-extrabold mt-3 tracking-tight">{value}</div><div className="muted text-xs mt-2">{desc}</div></div>}
export function Empty({title,detail}:{title:string;detail:string}){return <div className="glass card text-center py-14"><AlertCircle size={29} className="mx-auto mb-3 text-slate-500"/><div className="text-lg font-bold">{title}</div><p className="muted mt-2">{detail}</p></div>}
export function SectionHeading({eyebrow,title,subtitle,icon:Icon}:{eyebrow:string;title:string;subtitle:string;icon:LucideIcon}){return <div className="flex items-start gap-3 mb-6"><div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300"><Icon size={22}/></div><div><div className="eyebrow mb-1">{eyebrow}</div><h2 className="page-title gradient-text">{title}</h2><p className="muted mt-1 leading-relaxed">{subtitle}</p></div></div>}
export function TicketView({ticket,ruleId,index}:{ticket:Ticket;ruleId:LotteryKey;index:number}){
  const rule=RULES[ruleId];
  return <div className="rounded-xl bg-[#102B1E] border border-[#386347] p-3.5"><div className="flex items-center justify-between mb-3"><span className="eyebrow">JOGO {String(index+1).padStart(2,'0')}</span><span className="text-[11px] muted">{rule.extra==='columns'?'7 colunas':`${ticket.numbers.length} dezenas`}</span></div><div className="flex flex-wrap gap-2">{rule.extra==='columns'?(ticket.columns||[]).map((col,j)=><span key={j} className="flex flex-col items-center gap-1"><span className="text-[9px] muted">C{j+1}</span><Ball n={col[0]}/></span>):ticket.numbers.map(n=><Ball key={n} n={n} small/>)}</div>{ticket.extra&&(rule.extra==='month'||rule.extra==='team')&&<div className="text-xs text-aqua mt-3">{rule.extra==='month'?'Mês da Sorte':'Time escolhido'}: {ticket.extra}</div>}</div>
}
export function downloadText(filename:string,content:string,mime:string){const blob=new Blob(['\uFEFF'+content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}
