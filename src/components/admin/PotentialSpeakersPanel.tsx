import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Plus, Pencil, RefreshCw, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminFetch } from '../../utils/admin-fetch';
import { potentialPortrait, type ManagedPotentialSpeaker } from '../../hooks/usePotentialSpeakers';
import { POTENTIAL_PILLARS, type PotentialPillar } from '../../content/potentialSpeakers2027';
import './PotentialSpeakersPanel.css';
const blank = (): ManagedPotentialSpeaker => ({id:crypto.randomUUID(),name:'',title:'',bio:'',connection:'',pillars:[],image_key:'',image_url:'',is_visible:true,display_order:0,version:0});
export default function PotentialSpeakersPanel() {
 const {token,user} = useAdminAuth();
 const writable = ['Super Admin','Content Manager'].includes(user?.role || '');
 const [rows,setRows] = useState<ManagedPotentialSpeaker[]>([]);
 const [loading,setLoading] = useState(true), [busy,setBusy] = useState(false);
 const [error,setError] = useState(''), [message,setMessage] = useState('');
 const [draft,setDraft] = useState<ManagedPotentialSpeaker | null>(null);
 const [photo,setPhoto] = useState(''), [photoBusy,setPhotoBusy] = useState(false);
 const [search,setSearch] = useState('');
 const dialog = useRef<HTMLDialogElement>(null);
 const photoRead = useRef(0);
 const request = useCallback(async (method='GET',body?:unknown)=>{
  const response = await adminFetch('/.netlify/functions/potential-speakers',{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body ? {body:JSON.stringify(body)}:{})});
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Unable to manage potential speakers.');
  return payload;
 },[token]);
 const load = useCallback(async()=>{
  setLoading(true);setError('');
  try {const payload=await request();setRows(payload.speakers);} catch(e){setError(e instanceof Error?e.message:'Unable to load profiles.');} finally {setLoading(false);}
 },[request]);
 useEffect(()=>{void load();},[load]);
 const editing = draft !== null;
 useEffect(()=>{
  if (!editing || !dialog.current) return;
  dialog.current.showModal();
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
  return ()=>{document.body.style.overflow=overflow;};
 },[editing]);
 const close = ()=>{if(busy)return;photoRead.current++;setPhotoBusy(false);dialog.current?.close();setDraft(null);setPhoto('');};
 const open = (row:ManagedPotentialSpeaker)=>{photoRead.current++;setPhoto('');setError('');setDraft({...row,pillars:[...row.pillars]});};
 const toggle = async(row:ManagedPotentialSpeaker)=>{
  setBusy(true);setError('');setMessage('');
  try {
   const result=await request('PUT',{id:row.id,version:row.version,action:'visibility',is_visible:!row.is_visible});
   setRows(previous=>previous.map(item=>item.id===row.id?result.speaker:item));
   setMessage(`${row.name} is now ${result.speaker.is_visible?'visible on the home and Speakers pages':'hidden from both public pages'}.`);
  } catch(e){setError(e instanceof Error?e.message:'Unable to change visibility.');} finally{setBusy(false);}
 };
 const save = async(event:FormEvent)=>{
  event.preventDefault();if(!draft || busy || photoBusy)return;
  setBusy(true);setError('');setMessage('');
  try {
   await request(draft.version?'PUT':'POST',{...draft,...(photo?{imageBase64:photo}:{})});
   dialog.current?.close();setDraft(null);setPhoto('');
   setMessage(`${draft.name} saved. ${draft.is_visible?'Visible on both public pages.':'Saved as hidden.'} Participation remains unconfirmed.`);
   await load();
  } catch(e){setError(e instanceof Error?e.message:'Unable to save. Refresh before retrying if the request timed out.');} finally{setBusy(false);}
 };
 const field = <K extends keyof ManagedPotentialSpeaker>(key:K,value:ManagedPotentialSpeaker[K])=>setDraft(previous=>previous?{...previous,[key]:value}:null);
 const filtered=rows.filter(row=>`${row.name} ${row.title}`.toLowerCase().includes(search.toLowerCase()));
 return <section className="potential-admin" aria-labelledby="potential-admin-heading">
  <header className="potential-admin__header"><div><p className="potential-admin__eyebrow">BEYOND WHY / EDITORIAL LINEUP</p><h2 id="potential-admin-heading">Potential 2027 speakers</h2><p>Curate the voices shown on the home and Speakers pages. Proposed profiles are always labelled as unconfirmed.</p></div><div className="potential-admin__actions"><button type="button" onClick={()=>void load()} disabled={busy||loading} aria-label="Refresh potential speakers"><RefreshCw size={18}/>Refresh</button>{writable&&<button type="button" className="potential-admin__primary" onClick={()=>open({...blank(),display_order:Math.min(9999,Math.max(-1,...rows.map(row=>row.display_order))+1)})}><Plus size={18}/>Add potential speaker</button>}</div></header>
  <div className="potential-admin__bar"><p>{rows.filter(row=>row.is_visible).length} visible <span>/ {rows.length} profiles</span></p><label><span className="sr-only">Search potential speakers</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search potential speakers"/></label></div>
  {!draft&&error&&<p className="potential-admin__error" role="alert">{error} <button type="button" onClick={()=>void load()}>Reload profiles</button></p>}
  {message&&<p className="potential-admin__success" role="status">{message}</p>}
  {loading?<p role="status">Loading potential speakers…</p>:<div className="potential-admin__grid">{filtered.map(row=><article key={row.id} className={`potential-admin__card ${row.is_visible?'':'is-hidden'}`}><img src={potentialPortrait(row)} alt={row.name} width="800" height="1000" loading="lazy"/><div><p className="potential-admin__eyebrow">{row.is_visible?'Visible on website':'Hidden from website'}</p><h3>{row.name}</h3><p>{row.title}</p><p className="potential-admin__pillars">{row.pillars.map(p=>POTENTIAL_PILLARS[p]).join(' / ')}</p><div className="potential-admin__actions">{writable&&<><button type="button" disabled={busy} onClick={()=>void toggle(row)} aria-label={`${row.is_visible?'Hide':'Show'} ${row.name}`}>{row.is_visible?<EyeOff size={16}/>:<Eye size={16}/>} {row.is_visible?'Hide':'Show'}</button><button type="button" disabled={busy} onClick={()=>open(row)} aria-label={`Edit ${row.name}`}><Pencil size={16}/>Edit</button></>}</div></div></article>)}</div>}
  {!loading&&!error&&!filtered.length&&<p>No potential speakers match. {writable?'Add a profile to begin.':''}</p>}
  <dialog ref={dialog} className="potential-admin-dialog" aria-labelledby="potential-editor-title" onClose={()=>{photoRead.current++;setDraft(null);setPhoto('');setPhotoBusy(false);}} onCancel={e=>{if(busy)e.preventDefault();}}>
   {draft&&<form onSubmit={save}><header><div><p className="potential-admin__eyebrow">TEDxAmman 2027 / Potential voice</p><h2 id="potential-editor-title">{draft.version?'Edit potential speaker':'Add potential speaker'}</h2></div><button type="button" aria-label="Close potential speaker editor" disabled={busy} onClick={close}><X size={20}/></button></header><div className="potential-admin-editor"><div className="potential-admin-editor__photo">{(photo||potentialPortrait(draft))&&<img src={photo||potentialPortrait(draft)} alt="Portrait preview"/>}<label>Portrait photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024){setError('Use a JPEG, PNG or WebP photo under 4 MB.');e.target.value='';return;}
    const generation=++photoRead.current;setPhotoBusy(true);const reader=new FileReader();reader.onload=()=>{if(photoRead.current!==generation)return;setPhoto(String(reader.result));setPhotoBusy(false);setError('');};reader.onerror=()=>{if(photoRead.current!==generation)return;setPhotoBusy(false);setError('Unable to read this photo.');};reader.readAsDataURL(file);
   }}/></label><small>A clear portrait works best. The original image stays uncropped in the profile preview.</small><label>Or HTTPS photo URL<input type="url" placeholder="https://…" value={draft.image_url} disabled={busy} onChange={e=>{photoRead.current++;setPhotoBusy(false);setPhoto('');field('image_url',e.target.value);if(e.target.value)field('image_key','');}}/></label></div><fieldset disabled={busy} className="potential-admin-editor__fields"><label>Name<input required maxLength={160} value={draft.name} onChange={e=>field('name',e.target.value)}/></label><label>Professional title<input required maxLength={300} value={draft.title} onChange={e=>field('title',e.target.value)}/></label><fieldset><legend>Beyond Why pillars</legend><div className="potential-admin__pillars-select">{(Object.keys(POTENTIAL_PILLARS) as PotentialPillar[]).map(p=><label key={p}><input type="checkbox" checked={draft.pillars.includes(p)} onChange={e=>field('pillars',e.target.checked?[...draft.pillars,p]:draft.pillars.filter(item=>item!==p))}/>{POTENTIAL_PILLARS[p]}</label>)}</div></fieldset><label>Biography<textarea rows={5} maxLength={8000} value={draft.bio} onChange={e=>field('bio',e.target.value)}/></label><label>The Beyond Why connection<textarea rows={3} maxLength={2000} value={draft.connection} onChange={e=>field('connection',e.target.value)}/></label><div className="potential-admin-editor__options"><label>Display order<input type="number" min={0} max={9999} required value={draft.display_order} onChange={e=>field('display_order',Number(e.target.value))}/></label><label><input type="checkbox" checked={draft.is_visible} onChange={e=>field('is_visible',e.target.checked)}/>Visible on website</label></div></fieldset></div>{error&&<p className="potential-admin__error" role="alert">{error}</p>}<footer><p>Potential speaker · Participation is not confirmed.</p><button className="potential-admin__primary" disabled={busy||photoBusy} type="submit">{busy?'Saving…':photoBusy?'Reading photo…':'Save profile'}</button></footer></form>}
  </dialog>
 </section>;
}
