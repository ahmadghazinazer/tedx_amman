import {useEffect,useRef,useState} from 'react';
import {Mail,X} from 'lucide-react';
import SponsorOutreach from './SponsorOutreach';
import type {SponsorCalendarEvent,SponsorMeeting} from '../../utils/sponsorship';
const button='inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40';
export default function PartnerFollowup({event,source}:{event:SponsorCalendarEvent|SponsorMeeting;source:'calendar'|'meeting'}){
 const [open,setOpen]=useState(false);const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(open)dialog.current?.showModal();else dialog.current?.close();},[open]);
 const available=!!event.sponsor_id&&['scheduled','completed'].includes(event.status)&&Date.parse(event.ends_at)<=Date.now()&&Date.parse(event.ends_at)>Date.now()-90*86400000&&(!('review_state'in event)||event.review_state==='approved')&&(!('all_day'in event)||!event.all_day);
 if(!available)return null;
 return <div className="mt-4"><button className={button+' border-red-400/30 text-red-200'} onClick={()=>setOpen(true)}><Mail size={16}/>Thank partner & share proposal</button><dialog ref={dialog} className="w-[min(1200px,96vw)] max-h-[92dvh] overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-950 p-0 text-white backdrop:bg-black/80" onCancel={()=>setOpen(false)}><div className="sticky top-0 z-30 flex justify-between items-center gap-3 border-b border-white/10 bg-zinc-950 p-5"><div><h2 className="font-bold text-white">Post-meeting follow-up</h2><p className="mt-1 text-sm text-zinc-400">{event.title}</p></div><button className={button} onClick={()=>setOpen(false)} aria-label="Close partner follow-up"><X size={17}/></button></div>{open&&<div className="p-4 sm:p-6"><SponsorOutreach meeting={{id:event.id,version:event.version,sponsor_id:event.sponsor_id!,source}}/></div>}</dialog></div>;
}
