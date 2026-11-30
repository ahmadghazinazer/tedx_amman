import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square, RotateCcw } from 'lucide-react';

export function ShiftVoiceHandover({ ar, busy, upload, submit }: { ar: boolean; busy: boolean; upload: (file: File)=>Promise<string>; submit: (id: string)=>void }) {
  const generation=useRef(0);
  const stream=useRef<MediaStream|null>(null);
  const opening=useRef(false);
  const rec=useRef<MediaRecorder|null>(null);
  const [mode,setMode]=useState<'idle'|'opening'|'recording'|'uploading'>('idle');
  const [file,setFile]=useState<File|null>(null);
  const [url,setUrl]=useState('');
  const [error,setError]=useState('');
  const close=()=>{opening.current=false;generation.current++; if(rec.current?.state==='recording')rec.current.stop();rec.current=null;stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;};
  useEffect(()=>{
    function hidden(){if(document.hidden && (opening.current || stream.current)){close();setMode('idle');}}
    document.addEventListener('visibilitychange',hidden);return ()=>{document.removeEventListener('visibilitychange',hidden);close();};
  },[]);
  useEffect(()=>{const object=file?URL.createObjectURL(file):'';setUrl(object);return ()=>{if(object)URL.revokeObjectURL(object);};},[file]);
  async function start(){
    if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined'){setError(ar?'الميكروفون غير متاح. اكتب رسالتك.':'Microphone unavailable. You can type your handover.');return;}
    const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!type){setError(ar?'اكتب رسالتك على هذا الجهاز.':'Use the written handover on this device.');return;}
    close(); const id=generation.current; opening.current=true;setMode('opening');setError('');
    try{
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==generation.current){mic.getTracks().forEach(t=>t.stop());return;}
      opening.current=false;stream.current=mic;
      const recorder=new MediaRecorder(mic,{mimeType:type,audioBitsPerSecond:48000});rec.current=recorder;
      const chunks: Blob[]=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const limit=window.setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},60000);
      recorder.onstop=()=>{window.clearTimeout(limit);if(id!==generation.current)return;
        const mime=type.startsWith('audio/webm')?'audio/webm':'audio/mp4';
        const recording=new File(chunks,'handover.'+(mime==='audio/mp4'?'m4a':'webm'),{type:mime});
        close();setMode('idle');if(recording.size)setFile(recording);};
      recorder.onerror=()=>{window.clearTimeout(limit);close();setMode('idle');setError(ar?'جرّب مرة ثانية أو اكتب رسالتك.':'Try again or type your message.');};
      recorder.start(250);setMode('recording');
    }catch{if(id===generation.current){close();setMode('idle');setError(ar?'تعذّر فتح الميكروفون. يمكنك الكتابة.':'Microphone unavailable. You can type instead.');}}
  }
  async function share(){if(!file||busy||mode!=='idle')return;setMode('uploading');setError('');const id=generation.current;try{const media=await upload(file);if(id===generation.current)submit(media);}catch{setError(ar?'تعذّر رفع التسجيل. جرّب مجدداً.':'The recording did not upload. Try again.');}finally{if(id===generation.current)setMode('idle');}}
  return <div className="shift-voice-tools">
    {url && <audio controls preload="metadata" src={url} aria-label={ar?'استمع لتسجيلك':'Review your recording'} />}
    <button type="button" disabled={busy||mode==='opening'||mode==='uploading'} onClick={mode==='recording'?()=>rec.current?.stop():start}>
      {mode==='recording'?<Square size={15}/>:file?<RotateCcw size={15}/>:<Mic size={15}/>}
      {mode==='opening'?(ar?'جارٍ فتح الميكروفون…':'Opening microphone…'):mode==='recording'?(ar?'إيقاف التسجيل':'Stop recording'):file?(ar?'سجّل من جديد':'Record again'):(ar?'سجّل رسالة صوتية':'Record a voice note')}
    </button>
    {file&&mode!=='recording'&&<button type="button" disabled={busy||mode!=='idle'} onClick={share}><Send size={14}/>{ar?'أرسل التسجيل':'Send recording'}</button>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
