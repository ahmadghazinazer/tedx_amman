import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Search,Loader2,ArrowUpRight,X} from 'lucide-react';
import {useAdminAuth} from '../../context/AdminAuthContext';
import {fetchNetlifyFunction} from '../../utils/api';
import {canAccessAdminRoute} from '../../utils/admin-permissions';
import {adminWorkspaces} from '../../utils/admin-workspaces';
interface SearchResult {id:string;type:'registration'|'sponsor'|'contact'|'organizer'|'workspace';title:string;subtitle:string;url:string}
export default function OmniSearch(){
 const {token,isAuthenticated,user}=useAdminAuth(),navigate=useNavigate(),dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[records,setRecords]=useState<SearchResult[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[index,setIndex]=useState(0);
 const workspaces=useMemo(()=>{
  const term=query.trim().toLowerCase();
  const directory=[{path:'/admin',label:'Overview',description:'Priorities and personal shortcuts.',groupLabel:'Daily work'},...adminWorkspaces(user?.role,user?.pageAccess)];
  const matched=directory.filter(item=>canAccessAdminRoute(user?.role,item.path,user?.pageAccess)&&`${item.label} ${item.description} ${item.groupLabel}`.toLowerCase().includes(term));
  return (term?matched:matched.slice(0,8)).map(item=>({id:item.path,type:'workspace' as const,title:item.label,subtitle:item.description,url:item.path}));
 },[query,user?.role,user?.pageAccess]);
 const results=[...workspaces,...records];
 useEffect(()=>{const toggle=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(s=>!s);}};window.addEventListener('keydown',toggle);return()=>window.removeEventListener('keydown',toggle);},[]);
 useEffect(()=>{const el=dialog.current;if(open&&isAuthenticated){el?.showModal();setQuery('');setRecords([]);setError('');setIndex(0);input.current?.focus();}else el?.close();},[open,isAuthenticated]);
 useEffect(()=>{const term=query.trim();setIndex(0);if(!open||term.length<2){setRecords([]);setLoading(false);setError('');return;}const c=new AbortController();setLoading(true);setRecords([]);setError('');const timer=setTimeout(async()=>{try{const res=await fetchNetlifyFunction(`admin-api/global-search?q=${encodeURIComponent(term)}`,{headers:{Authorization:`Bearer ${token}`},signal:c.signal});const data=await res.json();if(!res.ok||!Array.isArray(data))throw new Error(data.error||'Unable to search records.');if(!c.signal.aborted)setRecords(data);}catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Unable to search records.');}finally{if(!c.signal.aborted)setLoading(false);}},300);return()=>{clearTimeout(timer);c.abort();};},[query,token,open]);
 const select=(r:SearchResult)=>{setOpen(false);navigate(r.url);};
 const keys=(e:React.KeyboardEvent)=>{if(e.key==='ArrowDown'){e.preventDefault();setIndex(i=>Math.min(i+1,Math.max(0,results.length-1)));}else if(e.key==='ArrowUp'){e.preventDefault();setIndex(i=>Math.max(0,i-1));}else if(e.key==='Enter'&&results[index]){e.preventDefault();select(results[index]);}};
 useEffect(()=>{if(open)dialog.current?.querySelector(`[data-result-index="${index}"]`)?.scrollIntoView({block:'nearest'});},[index,open]);
 if(!isAuthenticated)return null;
 return <dialog ref={dialog} className="ops-search-dialog" aria-label="Search admin workspaces and records" onCancel={e=>{e.preventDefault();setOpen(false);}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)setOpen(false);}}}>
 <div className="p-4 border-b border-white/10 flex items-center gap-3"><Search size={18} className="text-ted-red shrink-0"/><input ref={input} aria-label="Search admin workspaces and records" className="flex-1 min-w-0 bg-transparent text-white outline-none text-base" placeholder="Find a workspace, attendee or conversation…" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={keys}/>{loading&&<Loader2 size={16} className="animate-spin text-gray-400"/>}<button className="p-2 text-gray-400 hover:text-white" aria-label="Close search" onClick={()=>setOpen(false)}><X size={18}/></button></div>
 <div className="p-2 overflow-y-auto max-h-[60vh]">{!query&&<p className="px-3 py-2 text-[10px] uppercase tracking-[.18em] text-gray-500">Suggested workspaces · Type to find any tool or record</p>}{results.map((r,i)=><button key={`${r.type}-${r.id}`} data-result-index={i} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${i===index?'bg-red-950/30':'hover:bg-white/5'}`} onMouseEnter={()=>setIndex(i)} onClick={()=>select(r)}><div className="flex-1 min-w-0"><span className="block text-sm font-semibold text-white truncate">{r.title}</span><span className="block text-xs text-gray-400 truncate">{r.subtitle}</span></div><span className="text-[9px] uppercase tracking-wider text-gray-500">{r.type}</span><ArrowUpRight size={14} className="text-ted-red shrink-0"/></button>)}{error&&<p role="alert" className="text-red-300 p-4 text-sm">{error}</p>}{!results.length&&!loading&&!error&&<p className="p-6 text-center text-sm text-gray-400">No accessible results match this search.</p>}</div>
 <div className="border-t border-white/10 px-4 py-3 text-[10px] text-gray-500">↑ ↓ to navigate · Enter to open · Esc to close · Results follow your current access.</div></dialog>;
}
