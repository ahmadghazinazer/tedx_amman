import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, Radio } from 'lucide-react';
import MediaCapture from '../components/role-studio/MediaCapture';
import StudioSoundtrack from '../components/role-studio/StudioSoundtrack';
import { HANDOFF_LIMIT, NOTE_LIMIT } from '../lib/role-studio';
import type { Station, StudioAction, StudioAnswers } from '../lib/role-studio';
import theatre from '../assets/moments/2025/roman-theatre-concert-1600.webp';
import entrance from '../assets/moments/2025/theatre-day.webp';
import backstage from '../assets/moments/2025/stage-lights.webp';
import mediaDesk from '../assets/moments/2025/violin-stage.webp';
import village from '../assets/moments/2025/partner-square.webp';
import type { StudioRequest } from './RoleStudio';

interface Props {
  name: string; stations: Station[]; tasks: StudioAction[]; roles: { id: string; label: string }[];
  request: StudioRequest; onComplete: () => void;
}
const steps = ['Briefing', 'Station', 'Task board', 'First call', 'Change of plan', 'Handover', 'Crew introduction', 'Debrief', 'Review'];
const titles = ['Your first shift', 'Where will you start?', 'Pick two jobs you’d take.', 'Your radio comes to life.', 'A new message comes in.', 'Hand the shift over.', 'Introduce yourself to the crew.', 'Where would you like to work?', 'Review your shift.'];
const notes = [
  '', 'Choose one station. The next situation will happen there.',
  'A few teams need a hand before doors open. You can choose work from any team.',
  '', 'Use the new information to choose your next move.',
  'Write what you would actually say to the teammate taking over. Include what changed, what still needs doing and who should follow up.',
  'You can use a photo, a short video or a written introduction. You can also skip this step. Each option has equal standing in the review.',
  'Your preferences help the leads discuss a placement with you. You can choose the same team twice.',
  'Check your choices and attachments before sharing them with the organizing team.',
];
const empty: StudioAnswers = {version:1,station:'',tasks:[],decision:'',pivot:'',reason:'',handoff:'',accessNote:'',preferredRole:'',learnRole:''};

const scenePhotos: Record<string, { src: string; alt: string; caption: string }> = {
  arrival: {src: entrance, alt: 'The Roman Theatre and audience during the day', caption: 'The theatre by day'},
  backstage: {src: backstage, alt: 'The TEDxAmman stage under the show lights', caption: 'Stage lights'},
  media: {src: mediaDesk, alt: 'A violinist performing on the TEDxAmman stage', caption: 'A moment on stage'},
  village: {src: village, alt: 'Partner activities outside the TEDxAmman theatre', caption: 'Partner Village'},
};
const openingPhoto = {src: theatre, alt: 'The audience and stage at Amman’s Roman Theatre', caption: 'Roman Theatre'};

const sceneDeck = [openingPhoto, ...Object.values(scenePhotos)];

function StudioScene({ photo, loadStations }: { photo: typeof openingPhoto; loadStations: boolean }) {
  const [visible, setVisible] = useState(openingPhoto);
  useEffect(() => {
    if (photo === openingPhoto) {
      setVisible(openingPhoto);
      return;
    }
    let active = true;
    const image = new Image();
    image.onload = () => { if (active) setVisible(photo); };
    image.src = photo.src;
    return () => { active = false; };
  }, [photo]);
  return <aside className="rs-scene" aria-label="Shift setting">
    {sceneDeck.filter(frame => loadStations || frame === openingPhoto || frame === visible).map(frame =>
      <img key={frame.src} className={frame === visible ? 'rs-scene-image is-visible' : 'rs-scene-image'}
        alt={frame === visible ? frame.alt : ''} aria-hidden={frame !== visible}
        src={frame.src} width="1600" height="1067" />)}
    <div className="rs-scene-caption" key={visible.src}>
      <span><MapPin size={15} aria-hidden="true"/>Amman · 2025 archive</span><strong>{visible.caption}</strong>
    </div>
  </aside>;
}

function Choice({ id, group, label, detail, image, checked, multi = false, disabled = false, onSelect }: {
  id: string; group: string; label: string; detail?: string; image?: string; checked: boolean; multi?: boolean; disabled?: boolean; onSelect: () => void;
}) {
  return <label className={'rs-choice' + (image ? ' rs-station-card' : '') + (checked ? ' is-selected' : '') + (disabled ? ' is-muted' : '')}>
    <input type={multi ? 'checkbox' : 'radio'} name={group} value={id} checked={checked} disabled={disabled} onChange={onSelect}/>
    {image && <span className="rs-card-image"><img src={image} alt="" width="384" height="180" /></span>}
    <span className={'rs-mark' + (multi ? ' rs-square' : '')} aria-hidden="true">{checked && <Check size={13}/>}</span>
    <span className="rs-choice-copy"><strong>{label}</strong>{detail && <small>{detail}</small>}</span>
  </label>;
}

function Response({sender, children}: {sender: string; children: string}) {
  return <aside className="rs-message"><span className="rs-message-source"><Radio size={17} aria-hidden="true"/>{sender}<span className="rs-radio-signal" aria-hidden="true"><i/><i/><i/><i/><i/></span></span><p>{children}</p></aside>;
}

function encodedFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' && reader.result.includes(',') ? resolve(reader.result.slice(reader.result.indexOf(',') + 1)) : reject(new Error());
    reader.onerror = () => reject(new Error());
    reader.readAsDataURL(file);
  });
}

export default function RoleStudioSession({ name, stations, tasks, roles, request, onComplete }: Props) {
  const [step, setStep] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const [answers, setAnswers] = useState<StudioAnswers>(empty);
  const [photo, setPhoto] = useState<File|null>(null);
  const [video, setVideo] = useState<File|null>(null);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const stationDrafts = useRef(new Map<string,Pick<StudioAnswers,'decision'|'pivot'|'reason'|'handoff'>>());
  const heading = useRef<HTMLHeadingElement>(null);
  const uploaded = useRef(new WeakMap<File,string>());
  const inFlight = useRef(false);
  const wasNavigated = useRef(false);
  const sectionId = useId();
  const station = stations.find(item => item.id === answers.station);
  const photoScene = (station && scenePhotos[station.id]) || openingPhoto;
  const chosenAction = station?.actions.find(item => item.id === answers.decision);
  const nextAction = station?.updates.find(item => item.id === answers.pivot);
  const selectedRole = (id: string) => roles.find(role => role.id === id)?.label ?? '';
  const hasMedia = Boolean(photo || video);

  useEffect(() => {
    if (wasNavigated.current) heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (!answers.station && !photo && !video) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [answers.station, photo, video]);

  function go(to: number) { setError(''); wasNavigated.current = true; setStep(to); }
  function change(patch: Partial<StudioAnswers>) { setAnswers(prev => ({ ...prev, ...patch })); setError(''); }
  function chooseStation(id: string) {
    if (id === answers.station) return;
    const { station: previous, decision, pivot, reason, handoff } = answers;
    if (previous) stationDrafts.current.set(previous,{decision,pivot,reason,handoff});
    const draft = stationDrafts.current.get(id) ?? {decision:'',pivot:'',reason:'',handoff:''};
    change({station:id,...draft});
  }
  function attach(kind: 'photo'|'video', file: File|null) {
    if (kind === 'photo') setPhoto(file); else setVideo(file);
    setConsent(false); setError('');
  }
  function stepError(): string {
    switch (step) {
      case 1: return station ? '' : 'Choose a station to begin your shift.';
      case 2: return answers.tasks.length === 2 ? '' : 'Choose two jobs to continue.';
      case 3: return chosenAction ? '' : 'Choose the part of this situation you would take on.';
      case 4:
        if (!nextAction) return 'Choose your next move.';
        return answers.reason.trim() ? '' : 'Tell the lead what made this your priority.';
      case 5: return answers.handoff.trim() ? '' : 'Write a short handover to the incoming teammate.';
      case 7: return answers.preferredRole && answers.learnRole ? '' : 'Choose a team for both questions.';
      case 8: return hasMedia && !consent ? 'Confirm you want to share the attached media, or remove it.' : '';
      default: return '';
    }
  }
  async function upload(kind: 'photo'|'video', file: File | null) {
    if (!file) return null;
    const cached = uploaded.current.get(file);
    if (cached) return cached;
    setProgress('Sending your ' + kind + '…');
    const result = await request<{mediaId:string}>('upload', {kind, contentType:file.type, data:await encodedFile(file)});
    if (!result.mediaId) throw new Error();
    uploaded.current.set(file,result.mediaId);
    return result.mediaId;
  }
  async function advance() {
    if (inFlight.current) return;
    const issue = stepError();
    if (issue) { setError(issue); return; }
    if (editing !== null && step < steps.length - 1) {
      const nextMissing = !chosenAction ? 3 : !nextAction || !answers.reason.trim() ? 4 : !answers.handoff.trim() ? 5 : 8;
      if (nextMissing === 8) setEditing(null);
      go(nextMissing);
      return;
    }
    if (step < steps.length - 1) { go(step + 1); return; }
    inFlight.current = true; setSaving(true); setError('');
    try {
      const photoId = await upload('photo',photo);
      const videoId = await upload('video',video);
      setProgress('Submitting your shift…');
      await request('submit',{answers,media:{ photo:photoId,video:videoId }});
      onComplete();
    } catch (failure) {
      try {
        const session = await request<{status:string}>('open');
        if (['submitted','reviewed'].includes(session.status)) { onComplete(); return; }
      } catch { /* Keep the answers in this tab for a retry. */ }
      const status = (failure as {status?:number})?.status;
      setError(status === 413 || status === 415 ? 'One attachment could not be accepted. Go back to Crew introduction to remove it or choose another file.' :
        status === 401 || status === 403 || status === 410 ? 'This invitation is no longer active. Contact the person who invited you.' :
        'We couldn’t confirm submission. Your answers are still in this tab. Check your connection and try again.');
    } finally { inFlight.current = false; setSaving(false); setProgress(''); }
  }
  const review = [
    {label:'Station', value:station?.label, to:1},
    {label:'Two jobs', value:answers.tasks.map(id => tasks.find(task => task.id === id)?.label).join('\n'), to:2},
    {label:'First call', value:chosenAction?.label, to:3},
    {label:'Change of plan', value:nextAction?.label, to:4},
    {label:'Why this was your priority', value:answers.reason, to:4},
    {label:'Handover', value:answers.handoff, to:5},
    {label:'Crew introduction', value:[photo && 'Photo attached',video && 'Video attached',answers.accessNote.trim()].filter(Boolean).join('\n') || 'Skipped', to:6},
    {label:'Preferred team',value:selectedRole(answers.preferredRole),to:7},
    {label:'Team to learn from',value:selectedRole(answers.learnRole),to:7},
  ];

  return <div className="rs-layout" data-step={step}>
    <StudioScene photo={photoScene} loadStations={step > 0} />
    <section className="rs-desk" aria-labelledby={sectionId}>
      <div className="rs-progress"><span>TEDxAmman 2027 <b aria-hidden="true">/</b> Role studio</span><span>{step ? `${step} of 8` : 'Shift briefing'}</span><StudioSoundtrack step={step} /></div>
      <div className="rs-track" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={8} aria-valuenow={step} aria-valuetext={steps[step]}>
        {steps.slice(1).map((name,index) => <span key={name} className={index < step ? 'is-complete' : ''} />)}
      </div>
      <div className="rs-step" key={step}>
        {step > 0 && <p className="rs-kicker">{steps[step]}</p>}
        <h1 tabIndex={-1} ref={heading} id={sectionId}>{titles[step]}</h1>
        {notes[step] && <p className="rs-lede">{notes[step]}</p>}
        {step === 0 && <><p className="rs-lede">{name ? 'Welcome, ' + name + '.' : 'Welcome.'} Imagine it’s opening day at the Roman Theatre. The crew is on site, the first guests are arriving, and you have a radio in your hand.</p>
          <div className="rs-brief"><h2>Your assignment</h2><p>Join a station, respond when the plan changes and leave a handover for the next teammate. Then tell us which team you’d like to join.</p></div>
          <p className="rs-detail">Allow about 8–12 minutes. Work at your own pace and keep this tab open until you submit. A team lead reviews the work you choose and your handover. Photo and video are optional and carry no score.</p></>}
        {step === 1 && <fieldset className="rs-options rs-stations"><legend className="rs-sr">Choose one station</legend>{stations.map(item =>
          <Choice key={item.id} id={item.id} group="station" label={item.label} detail={item.brief} image={scenePhotos[item.id]?.src} checked={answers.station === item.id}
            onSelect={() => chooseStation(item.id)}/>)}</fieldset>}
        {step === 2 && <><p className="rs-count" role="status">{answers.tasks.length} of 2 selected</p><fieldset className="rs-options rs-grid"><legend className="rs-sr">Choose two jobs</legend>{tasks.map(item => {
          const selected = answers.tasks.includes(item.id);
          return <Choice key={item.id} id={item.id} group="jobs" label={item.label} multi checked={selected} disabled={!selected && answers.tasks.length === 2}
            onSelect={() => change({tasks:selected ? answers.tasks.filter(id => id !== item.id) : [...answers.tasks,item.id]})}/>;
        })}</fieldset></>}
        {step === 3 && station && <><Response sender={station.sender}>{station.message}</Response><fieldset className="rs-options"><legend>{station.decisionPrompt}</legend>
          {station.actions.map(item => <Choice key={item.id} id={item.id} group="decision" checked={answers.decision === item.id} label={item.label} onSelect={() => change({decision:item.id})}/>)}</fieldset></>}
        {step === 4 && station && <><Response sender={station.sender}>{station.update}</Response>
          <fieldset className="rs-options"><legend>What do you do next?</legend>{station.updates.map(item => <Choice key={item.id} id={item.id} group="update" checked={answers.pivot === item.id} label={item.label}
            onSelect={() => {if (answers.pivot !== item.id) change({pivot:item.id});}}/>)}</fieldset>
          {nextAction && <label className="rs-field rs-reason">What made this your priority?<textarea rows={2} maxLength={NOTE_LIMIT} value={answers.reason} dir="auto" onChange={e=>change({reason:e.target.value})}/></label>}</>}
        {step === 5 && nextAction && <><Response sender="Shift update">{nextAction.feedback}</Response>
          <label className="rs-field">Your handover<textarea value={answers.handoff} maxLength={HANDOFF_LIMIT} rows={5} dir="auto" onChange={e=>change({handoff:e.target.value})}/></label>
          <p className="rs-detail">English or Arabic is welcome. {answers.handoff.length} / {HANDOFF_LIMIT} characters</p></>}
        {step === 6 && <><div className="rs-media"><h2>Crew photo</h2><p>Take or choose a photo of yourself for the team introduction.</p><MediaCapture kind="photo" value={photo} onChange={file=>attach('photo',file)}/></div>
          <div className="rs-media"><h2>Video handover</h2><p>In up to 30 seconds, introduce yourself and give your teammate the most important update from your shift.</p><MediaCapture kind="video" value={video} onChange={file=>attach('video',file)}/></div>
          <label className="rs-field">Written introduction (optional)<textarea rows={3} maxLength={NOTE_LIMIT} dir="auto" value={answers.accessNote} onChange={e=>change({accessNote:e.target.value})}/></label>
          <p className="rs-detail">You can use the written introduction and your earlier handover in place of either recording. Files are shared when you submit.</p></>}
        {step === 7 && <div className="rs-fields">{(['preferredRole','learnRole'] as const).map((field,index)=><label className="rs-field" key={field}>
          {index === 0 ? 'Which team is your first choice?' : 'Which team would you like to learn from?'}
          <select value={answers[field]} onChange={e=>change({[field]:e.target.value})}><option value="" disabled>Choose a team</option>
            {roles.map(role=><option key={role.id} value={role.id}>{role.label}</option>)}</select></label>)}</div>}
        {step === 8 && <><dl className="rs-review">{review.map(item=><div key={item.label}><dt>{item.label}</dt><dd dir="auto">{item.value}</dd>
          <button className="rs-edit" disabled={saving} aria-label={'Edit '+item.label} onClick={()=>{setEditing(item.to);go(item.to);}}>Edit</button></div>)}</dl>
          {hasMedia && <label className="rs-consent"><input type="checkbox" checked={consent} disabled={saving} onChange={e=>{setConsent(e.target.checked);setError('');}}/>
            I agree to share the attached media with the TEDxAmman team leads reviewing my role preferences.</label>}</>}
      </div>
      {error && <p className="rs-error" role="alert">{error}</p>}
      <div className="rs-actions">{step > 0 && <button className="rs-back" disabled={saving} onClick={()=>{setEditing(null);go(step-1);}}><ArrowLeft size={16} aria-hidden="true"/> Back</button>}
        <button type="button" className="rs-primary" disabled={saving} onClick={advance}>{saving ? progress || 'Submitting…' : step === 0 ? 'Start my shift' : step === 8 ? 'Submit my shift' : editing !== null ? 'Save changes' : step === 6 && !hasMedia && !answers.accessNote.trim() ? 'Skip for now' : 'Continue'}
          {!saving && <ArrowRight size={17} aria-hidden="true"/>}</button></div>
    </section>
  </div>;
}
