import { useEffect, useState } from 'react';
import { POTENTIAL_PORTRAITS_2027, POTENTIAL_SPEAKERS_2027, type PotentialSpeaker } from '../content/potentialSpeakers2027';
export interface ManagedPotentialSpeaker extends Omit<PotentialSpeaker,'image'> {
 image_key: string; image_url: string; display_order: number; is_visible: boolean; version: number;
}
export function potentialPortrait(speaker: Pick<ManagedPotentialSpeaker,'image_key'|'image_url'>) {
 if (/^https:\/\//i.test(speaker.image_url)) return speaker.image_url;
 return POTENTIAL_PORTRAITS_2027[speaker.image_key] || '';
}
export function usePotentialSpeakers() {
 const [speakers,setSpeakers] = useState<PotentialSpeaker[]>([]);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState(false);
 const [retry,setRetry] = useState(0);
 useEffect(()=>{
  const controller = new AbortController();
  const load = async () => {
   try {
    const response = await fetch('/.netlify/functions/potential-speakers',{signal:controller.signal,cache:'no-store'});
    if (!response.ok) throw new Error('Unavailable');
    const payload = await response.json();
    if (!Array.isArray(payload.speakers)) throw new Error('Invalid response');
    if (!controller.signal.aborted) {setSpeakers(payload.speakers.map((item: ManagedPotentialSpeaker)=>({...item,image:potentialPortrait(item)})));setError(false);}
   } catch {
    if (controller.signal.aborted) return;
    // Explicit local preview only; a production failure must never re-show hidden profiles.
    if (import.meta.env.DEV && import.meta.env.VITE_CONFERENCE_2027_PREVIEW==='true') setSpeakers(POTENTIAL_SPEAKERS_2027);
    else {setSpeakers([]);setError(true);}
   } finally { if (!controller.signal.aborted) setLoading(false); }
  };
  void load();
  const refresh = () => { if (document.visibilityState==='visible') void load(); };
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  const interval = setInterval(refresh,60000);
  return ()=>{controller.abort();clearInterval(interval);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[retry]);
 return {speakers,loading,error,reload:()=>{setLoading(true);setError(false);setRetry(value=>value+1);}};
}
