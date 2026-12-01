'use client';
/** Sincroniza "Meus jogos" com o Neon por um código secreto (sem login). Funciona offline: localStorage é a fonte local. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {mergeSaved,newSyncKey,SYNC_KEY_RE,type SavedSet} from '@/lib/saved';

const KEY='lottomind.sync.key',DELETED='lottomind.saves.deleted.v1';
export type SyncState={key:string|null;status:'off'|'syncing'|'ok'|'error';message:string;lastSync:Date|null};

export function useSavedSync(saved:SavedSet[],setSaved:(v:SavedSet[])=>void,ready:boolean){
  const [state,setState]=useState<SyncState>({key:null,status:'off',message:'',lastSync:null});
  const deleted=useRef<string[]>([]);const savedRef=useRef(saved);savedRef.current=saved;
  const lastSent=useRef('');const timer=useRef<number|undefined>(undefined);
  useEffect(()=>{try{deleted.current=JSON.parse(localStorage.getItem(DELETED)||'[]');const k=localStorage.getItem(KEY);if(k&&SYNC_KEY_RE.test(k))setState(s=>({...s,key:k,status:'ok'}));}catch{}},[]);
  const persistDeleted=()=>{try{localStorage.setItem(DELETED,JSON.stringify(deleted.current.slice(-5000)))}catch{}};
  const syncNow=useCallback(async(key=state.key)=>{
    if(!key)return;
    setState(s=>({...s,status:'syncing',message:''}));
    try{
      const body=JSON.stringify({sets:savedRef.current,deleted:deleted.current});
      const r=await fetch('/api/saves',{method:'POST',headers:{'Content-Type':'application/json','x-sync-key':key},body});
      const j=await r.json();if(!r.ok)throw Error(j.error||'Falha na sincronização');
      deleted.current=j.deleted;persistDeleted();
      const local=mergeSaved({sets:savedRef.current,deleted:[]},{sets:j.sets,deleted:j.deleted});
      lastSent.current=JSON.stringify(local.sets);
      if(JSON.stringify(local.sets)!==JSON.stringify(savedRef.current))setSaved(local.sets);
      setState(s=>({...s,status:'ok',message:'',lastSync:new Date()}));
    }catch(e){setState(s=>({...s,status:'error',message:e instanceof Error?e.message:'Erro'}))}
  },[state.key,setSaved]);
  // Envia alterações locais (com atraso de 1,5 s) e busca as de outros aparelhos ao voltar à aba.
  useEffect(()=>{if(!ready||!state.key)return;if(JSON.stringify(saved)===lastSent.current)return;
    window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>{void syncNow()},1500);return ()=>window.clearTimeout(timer.current)},[saved,ready,state.key,syncNow]);
  useEffect(()=>{if(!state.key)return;const f=()=>{if(document.visibilityState==='visible')void syncNow()};
    document.addEventListener('visibilitychange',f);void syncNow();return ()=>document.removeEventListener('visibilitychange',f)},[state.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const connect=(raw?:string)=>{const key=(raw??newSyncKey(n=>crypto.getRandomValues(new Uint8Array(n)))).trim().toUpperCase();
    if(!SYNC_KEY_RE.test(key)){setState(s=>({...s,status:'error',message:'Código inválido. Formato: XXXX-XXXX-XXXX-XXXX-XXXX'}));return;}
    try{localStorage.setItem(KEY,key)}catch{};setState(s=>({...s,key,status:'syncing'}));void syncNow(key);};
  const disconnect=()=>{try{localStorage.removeItem(KEY)}catch{};setState({key:null,status:'off',message:'',lastSync:null})};
  const remove=(id:string)=>{deleted.current=[...deleted.current,id];persistDeleted();setSaved(savedRef.current.filter(x=>x.id!==id));};
  return {state,connect,disconnect,syncNow,remove};
}
