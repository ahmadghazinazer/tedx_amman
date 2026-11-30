import { useEffect, useRef, useState } from 'react';
import { Accessibility, ArrowLeft, ArrowRight, CalendarDays, Camera, CheckCheck, CirclePause, Clock3, Headphones, Hourglass, MapPin, MessageCircle, Mic, Radio, ScanLine, Search, Send, Ticket, UsersRound } from 'lucide-react';
import type { ShiftAct, ShiftView } from '../../../lib/role-studio-shift';
import partnerPhoto from '../../../assets/moments/2025/partner-square.webp';
import theatrePhoto from '../../../assets/moments/2025/theatre-day.webp';
import { TheatreFloorMap } from './TheatreFloorMap';
import { ShiftVoiceHandover } from './ShiftVoiceHandover';
import { useShiftRadio } from './useShiftRadio';
import ShiftVoiceNote from './ShiftVoiceNote';
import './ShiftFloor.css';

export interface ShiftFloorProps {
  view: ShiftView; busy: boolean; muted?: boolean;
  act: (move: string, value?: unknown, meta?: Pick<ShiftAct,'elapsedMs'|'activeClockMs'|'audioPlayed'|'transcriptRead'>) => void | Promise<unknown>;
  uploadHandover?: (file: File) => Promise<string>;
}

function formatTime(minutes: number, ar: boolean) {
  return new Intl.DateTimeFormat(ar?'ar-JO':'en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(Date.UTC(2027,0,1,0,minutes)));
}

const callIds=['core.gate','core.clicker','core.banner','core.guest'];
const signalAt=[0,12000,25000,40000];
const guestIcons:Record<string,typeof ScanLine>={'cx.scan':ScanLine,'cx.date':CalendarDays,'cx.friend':Search,'cx.access':Accessibility};
function IncomingCalls({current,arrived,gate,ar}:{current:number;arrived:number;gate:string;ar:boolean}) {
  const labels=ar?['بوّابة '+gate,'الكواليس','القرية','ضيف بالموقع']:['Gate '+gate,'Backstage','Village','In person'];
  const waiting=arrived-current-1;
  const status=ar?['تمّ الردّ','مفتوح','بالانتظار','على الخطّ']:['Answered','Open','Waiting','Standing by'];
  return <div className="shift-inbox">
    <div className="shift-inbox-heading"><span><Radio size={13}/>{ar?'نداءات المناوبة':'Duty calls'}</span><span aria-live="polite" aria-atomic="true" data-arrived={arrived}>{ar?'قيد الانتظار':'Waiting'} <b>{waiting}</b></span></div>
    <ol>{callIds.map((key,i)=>{
      const state=i<current?0:i===current?1:i<arrived?2:3;
      return <li key={key} data-signal={state} aria-current={i===current?'step':undefined}><i aria-hidden="true"/><span>{labels[i]}</span><small>{status[state]}</small></li>;
    })}</ol>
  </div>;
}

function MomentPanel({ view,busy,muted=true,act,uploadHandover }: ShiftFloorProps) {
  const { moment,locale }=view, ar=locale==='ar', t=(en:string,arabic:string)=>ar?arabic:en;
  const [handoff,setHandoff]=useState(false);
  const [typing,setTyping]=useState(false);
  const [work,setWork]=useState('');
  const [brief,setBrief]=useState('');
  const [swiping,setSwiping]=useState(0);
  const [running,setRunning]=useState(!view.clock.paused);
  const [elapsed,setElapsed]=useState(0);
  const spent = useRef(0), activeSince=useRef<number|null>(null);
  const touch=useRef<{x:number;y:number}|null>(null);
  const listened=useRef(false), read=useRef(false);
  const isText = typing || moment.kind==='work'|| moment.kind==='handover';
  const isJournalist=moment.id==='cx.journalist', isInterrupt=moment.id==='core.interrupt'||isJournalist;
  const isCX=moment.section==='cx', isGuest=moment.photo==='guest', isBrief=moment.kind==='work';
  useEffect(()=>{
    function current(){return spent.current + (activeSince.current===null?0:performance.now()-activeSince.current);}
    function visibility(){
      if(activeSince.current!==null){spent.current=current();activeSince.current=null;}
      if((running||isText)&&!document.hidden&&!busy)activeSince.current=performance.now();
      setElapsed(current());
    }
    visibility();
    const timer=window.setInterval(()=>{if(activeSince.current!==null)setElapsed(current());},380);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{if(activeSince.current!==null){spent.current=current();activeSince.current=null;}window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);};
  },[running,isText,busy]);
  const liveMs=()=>Math.round(spent.current + (activeSince.current===null?0:performance.now()-activeSince.current));
  const [pausedAt,setPausedAt]=useState<number|null>(null);
  function compose(){setPausedAt(liveMs());setTyping(true);}
  function send(move:string,value?:unknown) {
    if(busy)return;
    const elapsedMs=liveMs();
    void act(move,value,{elapsedMs,activeClockMs:clockTime(elapsedMs),audioPlayed:listened.current,transcriptRead:read.current});
  }
  function clockTime(ms:number) {return moment.kind==='handover'||isBrief ? 0 : Math.min(180000,pausedAt ?? ms);}
  const gameElapsed=clockTime(elapsed);
  const clock=Math.min(990,view.clock.minutes+Math.floor(((view.clock.remainderMs??0)+gameElapsed)/9000));
  const callIndex=callIds.indexOf(moment.id);
  const radioMs=(view.clock.dispatchMs??0)+gameElapsed;
  const arrived=Math.max(callIndex+1,signalAt.filter(ms=>radioMs>=ms).length);
  useShiftRadio(moment.id+(callIndex>=0?'.'+arrived:''),muted,isInterrupt,isText||!running,clock===989);
  const queue=Math.min(60,view.queue+Math.min(8,Math.floor(gameElapsed/10500)));
  const photo=moment.photo==='banner'?partnerPhoto:moment.photo==='theatre'?theatrePhoto:null;
  const anonymousSpeaker=moment.speaker?.[locale]??(isJournalist?t('Press desk','مكتب الصحافة'):isCX?t('At the door','عالباب'):t('Duty crew','فريق المناوبة'));
  const typingOnly=isText && (moment.kind==='handover'||isBrief);
  const dispatch=(move:string)=>{if(move==='handoff'){setHandoff(true);setRunning(true);}else send(move);};
  const timedSeconds=moment.kind==='handover'?60:isJournalist?10:null;
  const left=timedSeconds===null?null:Math.max(0,timedSeconds-Math.floor(elapsed/1000));
  const currentPhoto = isGuest ? theatrePhoto : photo;
  const Avatar=isJournalist?Mic:isGuest?Camera:guestIcons[moment.id]??(isCX?UsersRound:Radio);
  return <div className={'shift-floor '+(isCX?'shift-cx':'shift-core')} data-moment={moment.id} data-kind={moment.kind}>
    <div className="shift-floor-top"><span><i/>{isCX?t('Entrance desk','مكتب الدخول'):t('Roman Theatre','المدرّج الروماني')}</span>
      <span className="shift-clock" aria-label={t('Shift time','وقت المناوبة')+' '+formatTime(clock,ar)} data-minutes={clock}><Clock3 size={13}/><bdi>{formatTime(clock,ar)}</bdi>{isText && <CirclePause size={12} aria-label={t('Clock paused','الوقت متوقّف')}/>}</span>
      {!running&&!isText&&<button className="shift-wake" type="button" onClick={()=>setRunning(true)}>{t('Resume clock','شغّل الساعة')}</button>}
    </div>
    {moment.kind==='triage' && <IncomingCalls current={callIndex} arrived={arrived} gate={view.gate} ar={ar}/>}
    {!isCX && <TheatreFloorMap view={view} queue={queue} busy={busy} place={send}/>}
    {isCX && <div className="shift-door-line">
      <div className="shift-gate-number"><span>{t('Gate','بوّابة')}</span><strong>{view.gate}</strong></div>
      <div className="shift-door-stream"><div className="shift-mini-people" aria-hidden="true">{Array.from({length:Math.min(12,queue)},(_,i)=><i key={i} style={{animationDelay:(i%5)*.12+'s'}}/>)}</div>
        <span>{t('In line','بانتظار الدخول')} <b data-queue-count={queue}>{queue}</b></span></div><Ticket aria-hidden="true" size={24}/>
    </div>}
    {view.lastEvent && <div className="shift-last-event" role="status"><CheckCheck size={15} aria-hidden="true"/><span>{view.lastEvent.text[locale]}</span></div>}
    <article className={'shift-live-card'+(isInterrupt?' shift-interrupt':'')+(isGuest?' shift-in-person':'')} data-call={moment.id}
      style={swiping?{transform:'translateX('+Math.max(-36,Math.min(36,swiping*.4))+'px) rotate('+Math.max(-2,Math.min(2,swiping/30))+'deg)'}:undefined}
      onPointerDown={e=>{if(moment.kind!=='triage'||busy||(e.target as HTMLElement).closest('details,summary,a,button,input,select,textarea,label,audio,video,[contenteditable=true],[role=button]'))return;touch.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{if(touch.current)setSwiping(e.clientX-touch.current.x);}} onPointerCancel={()=>{touch.current=null;setSwiping(0);}}
      onPointerUp={e=>{const start=touch.current;touch.current=null;setSwiping(0);if(!start)return;
        const dx=e.clientX-start.x,dy=e.clientY-start.y;
        if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.4)dispatch((ar?-dx:dx)>0?'handoff':'handle');
      }}>
      <div className="shift-from"><span className="shift-avatar" aria-hidden="true"><Avatar size={17}/></span>
        <span><small>{isInterrupt?t('Incoming interruption','اتصال عاجل'):isGuest?t('In person','وجهاً لوجه'):isCX?t('Guest message','رسالة ضيف'):moment.kind==='place'?t('Crew dispatch','توزيع الفريق'):t('Duty channel','قناة المناوبة')}</small><b>{anonymousSpeaker}</b></span>
        {left!==null&&<span className="shift-wall-clock" title={t('Suggested response time','وقت مقترح للإجابة')}><Hourglass size={12}/><bdi>{left}s</bdi></span>}
      </div>
      <h2>{moment.title[locale]}</h2>
      {currentPhoto && <figure className={'shift-attachment'+(isGuest?' shift-camera-view':'')}><img src={currentPhoto} alt={isGuest||moment.photo==='theatre'?t('The Roman Theatre on event day','المدرّج الروماني يوم المؤتمر'):t('Partner Village at TEDxAmman','قرية الشركاء في TEDxAmman')}/>
        <figcaption>{isGuest?<><Camera size={13}/>{t('At your side','جنبك')}</>:<><MapPin size={13}/>{moment.photo==='theatre'?t('Roman Theatre · archive','المدرّج الروماني · الأرشيف'):t('Partner Village · archive','قرية الشركاء · الأرشيف')}</>}</figcaption></figure>}
      {(!moment.transcript || moment.message[locale]!==moment.transcript[locale]) && <p className="shift-bubble" dir="auto">{moment.message[locale]}</p>}
      {moment.transcript && <ShiftVoiceNote key={locale} text={moment.transcript[locale]} locale={locale} elevenLabsAudio={moment.elevenLabsAudio?.[locale]} muted={muted} onPlayed={()=>{listened.current=true;setRunning(true);}} onRead={()=>{read.current=true;setRunning(true);}}/>}
    </article>
    {moment.kind==='triage' && <div className="shift-triage-buttons">{moment.options.map(option=><button type="button" key={option.id} data-move={option.id} aria-pressed={option.id==='handoff'?handoff:undefined} disabled={busy} onClick={()=>dispatch(option.id)}>
      {option.id==='handle'?<Headphones size={18}/>:option.id==='handoff'?<ArrowRight size={18}/>:<Hourglass size={18}/>}<span>{option.label[locale]}</span></button>)}</div>}
    {handoff&&<fieldset className="shift-chips"><legend>{t('Who gets the call?','لمَن تحوّل النداء؟')}</legend>{moment.owners?.map(owner=><button type="button" key={owner.id} data-owner={owner.id} disabled={busy} onClick={()=>send('handoff',owner.id)}><span className="shift-owner-dot">{owner.label[locale].slice(0,1)}</span>{owner.label[locale]}</button>)}</fieldset>}
    {(moment.kind==='reply'||moment.kind==='pulse')&&<div className="shift-chips" role="group" aria-label={moment.title[locale]}>{moment.options.map(option=><button type="button" key={option.id} data-move={option.id} disabled={busy} onClick={()=>send(option.id)}>{option.label[locale]}</button>)}
      {moment.freeReply&&!typing&&<button type="button" data-reply="custom" disabled={busy} onClick={compose}><MessageCircle size={14}/>{t('Type my reply','أكتب ردّي')}</button>}</div>}
    {isBrief && <fieldset className="shift-chips"><legend>{t('Choose your assignment','اختَر مهمتك')}</legend>{moment.options.map(option=><button type="button" key={option.id} data-brief={option.id} aria-pressed={brief===option.id} disabled={busy} onClick={()=>setBrief(option.id)}>{option.label[locale]}</button>)}</fieldset>}
    {(typingOnly || typing) && <div className="shift-composer">
      <label>{isBrief&&brief?moment.options.find(o=>o.id===brief)?.hint?.[locale]??t('Your message','رسالتك'):t('Your message','رسالتك')}
        <textarea rows={3} dir="auto" maxLength={moment.kind==='handover'?300:moment.kind==='work'?1200:500} value={work} disabled={busy}
          onChange={e=>setWork(e.target.value)} placeholder={t('Write in Arabic or English…','اكتب بالعربي أو بالإنجليزي…')}/></label>
      <button type="button" data-submit disabled={busy||!work.trim()||(isBrief&&!brief)} onClick={()=>send(isBrief?brief:'text',work.trim())}><Send size={15}/>{t('Send','إرسال')}</button>
      {moment.kind==='handover'&&uploadHandover&&<ShiftVoiceHandover ar={ar} busy={busy} upload={uploadHandover} submit={id=>send('voice',id)}/>}
    </div>}
    {moment.kind==='triage'&&!handoff&&<p className="shift-swipe-hint"><ArrowLeft size={12}/>{t('Swipe to handle or hand off, or tap a response.','اسحب لتتولّى النداء أو تحوّله، أو اضغط على ردّ.')}<ArrowRight size={12}/></p>}
  </div>;
}

export default function ShiftFloor(props: ShiftFloorProps) {
  const {moment}=props.view;
  return <MomentPanel key={moment.id} {...props}/>;
}
