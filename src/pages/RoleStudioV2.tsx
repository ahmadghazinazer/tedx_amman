import { encodedFile } from '../components/role-studio/encodedFile';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import V2Scene from '../components/role-studio/V2Scene';
import StudioSoundtrack from '../components/role-studio/StudioSoundtrack';
import { emptyModule, emptyV2Draft, type V2Draft, type V2Invitation, type V2Locale } from '../components/role-studio/V2Types';
import { ConsentStage, ProfileStage, TaskStage } from '../components/role-studio/V2Intake';
import { CoreStage, ModuleStage } from '../components/role-studio/V2Exercises';
import { stageError, moduleError } from '../components/role-studio/V2Validation';
import { CameraStage, PreferenceStage, ReviewStage } from '../components/role-studio/V2Debrief';
import type { StudioRequest } from './RoleStudio';
import './RoleStudioV2.css';

const steps = [
  ['Your first shift','مناوبتك الأولى'], ['About you','لنتعرّف عليك'], ['Pick your work','اختر مهامك'],
  ['Four calls on the radio','أربعة نداءات على اللاسلكي'], ['Team exercises','مهام الفريقين'],
  ['Introduce yourself','عرّفنا بنفسك'], ['Choose your teams','اختر فرقك'],
] as const;

function readDraft(value: V2Invitation['draft']): V2Draft {
  const fresh = emptyV2Draft();
  return { ...fresh,...value, consent:{...fresh.consent,...value?.consent},profile:{...fresh.profile,...value?.profile},
    picks:{...fresh.picks,...value?.picks},core:{...fresh.core,...value?.core},modules:value?.modules ?? {},
    camera:{...fresh.camera,...value?.camera},debrief:{...fresh.debrief,...value?.debrief} };
}

export default function RoleStudioV2({ session, request, onComplete, onLocaleChange }: {
  session: V2Invitation; request: StudioRequest; onComplete: (locale: V2Locale) => void; onLocaleChange: (locale: V2Locale) => void;
}) {
  const [latest,setLatest] = useState(session);
  const [draft,setDraft] = useState(() => readDraft(session.draft));
  const [stage,setStage] = useState(session.stage);
  const [moduleIndex,setModuleIndex] = useState(0);
  const [review,setReview] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [conflict,setConflict] = useState(false);
  const [dirty,setDirty] = useState(false);
  const [files,setFiles] = useState<Record<'photo'|'video',File | null>>({ photo:null,video:null });
  const uploading = useRef(new WeakMap<File,{ id: string; promptTeam?: string }>());
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const navigated = useRef(false);
  const locale = draft.locale;
  const t = (en: string,ar: string) => locale === 'ar' ? ar : en;
  const bank = latest.bank;
  const module = bank.modules[moduleIndex];
  const teamName = (id: string) => bank.teams.find(team => team.id === id)?.name[locale];
  const stageTitle = review ? t('Review your shift','راجع مناوبتك') : stage === 4 && module ? teamName(module.teamId) : t(steps[stage][0],steps[stage][1]);
  useEffect(() => { if (navigated.current) heading.current?.focus(); },[stage,moduleIndex,review]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);
  useEffect(() => {
    const html = document.documentElement;
    const lang = html.lang;
    html.lang = locale;
    onLocaleChange(locale);
    return () => { html.lang = lang; };
  },[locale, onLocaleChange]);

  function patch<K extends keyof V2Draft>(key: K, value: V2Draft[K]) {
    setDraft(previous => ({ ...previous,[key]:value })); setDirty(true); setError('');
  }
  function changeStage(destination: number) {
    navigated.current = true; setStage(destination); setReview(false); setModuleIndex(0); setError('');
  }
  function setFile(kind: 'photo'|'video',file: File|null) {
    setFiles(previous => ({ ...previous,[kind]:file }));
    setDraft(previous => ({ ...previous,camera:{...previous.camera,[kind]:null} })); setDirty(true); setError('');
  }
  async function fileId(kind: 'photo'|'video') {
    const file = files[kind];
    if (!file) return draft.camera[kind];
    const promptTeam = kind === 'video' ? bank.modules[0]?.teamId : undefined;
    const cached = uploading.current.get(file);
    if (cached && cached.promptTeam === promptTeam) return cached.id;
    const result = await request<{mediaId:string}>('upload',{ kind,contentType:file.type,data:await encodedFile(file),cameraConsent:true,promptTeam });
    if (!result.mediaId) throw new Error();
    uploading.current.set(file,{ id:result.mediaId, promptTeam });
    return result.mediaId;
  }
  function accept(next: V2Invitation) {
    setLatest(next); setDraft(readDraft(next.draft)); setDirty(false); setConflict(false); setFiles({photo:null,video:null}); changeStage(next.stage);
  }
  async function reloadSaved() {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true);
    try {
      const next = await request<V2Invitation>('open');
      if (next.status === 'submitted' || next.status === 'reviewed') onComplete(locale);
      else accept(next);
    } catch { setError(t('Reopen the invitation to load the saved stage.', 'أعِد فتح الدعوة للوصول إلى المرحلة المحفوظة.')); }
    finally { inFlight.current = false; setBusy(false); }
  }
  function previous() {
    if (review) { setReview(false); setError(''); return; }
    if (stage === 4 && moduleIndex === 1) { setModuleIndex(0); setError(''); return; }
    changeStage(Math.max(0,stage-1));
  }
  async function advance() {
    if (inFlight.current || conflict) return;
    const message = stage === 4 ? moduleError(module,draft.modules,t) : stageError(stage,draft,bank,t,files);
    if (message) { setError(message); return; }
    if (stage === 4 && moduleIndex === 0) { navigated.current = true; setModuleIndex(1); setError(''); return; }
    inFlight.current = true; setBusy(true); setError('');
    try {
      if (stage === 6 && review) {
        await request('submit-v2',{ revision:latest.revision,draft }); setDirty(false); onComplete(locale); return;
      }
      let outgoing = draft;
      if (stage === 5 && draft.camera.enabled) {
        const photo = await fileId('photo'); const video = await fileId('video');
        outgoing = { ...draft,camera:{...draft.camera,photo,video} };
      }
      const next = await request<V2Invitation>('save-v2',{ stage,revision:latest.revision,draft:outgoing });
      accept(next);
      if (stage === 6) setReview(true);
    } catch (caught) {
      if (stage === 6 && review) {
        try {
          const receipt = await request<{ status: string }>('open');
          if (receipt.status === 'submitted' || receipt.status === 'reviewed') { setDirty(false); onComplete(locale); return; }
        } catch { /* Keep edits in memory until a retry succeeds. */ }
      }
      const status = (caught as {status?:number}).status;
      if (status === 409) { setConflict(true); setError(t('A newer version was saved. Load it to continue.', 'توجد نسخة محفوظة أحدث. حمّلها للمتابعة.')); }
      else if (status === 401 || status === 403 || status === 410) setError(t('This invitation is no longer active. Contact the person who invited you.', 'انتهت صلاحية هذه الدعوة. تواصل مع الشخص الذي أرسلها لك.'));
      else if (status === 415 || status === 413) setError(t('An attachment could not be accepted. Choose a smaller JPG, PNG, WebM or MP4 file and try again.', 'تعذّر قبول أحد المرفقات. اختر ملفاً أصغر بصيغة JPG أو PNG أو WebM أو MP4 ثم حاول مجدداً.'));
      else if (status === 400 || status === 422) setError(t('Check the answers in this stage and try again.', 'راجع إجابات هذه المرحلة وحاول مجدداً.'));
      else setError(t('We could not confirm that your work was saved. Your edits are still here. Check your connection and try again.', 'تعذّر التأكّد من حفظ إجاباتك. ما زالت تعديلاتك هنا، تحقّق من اتصالك وحاول مجدداً.'));
    } finally { inFlight.current = false; setBusy(false); }
  }
  return <div className="rs-layout rs-v2" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
    <V2Scene stage={stage} teamId={module?.teamId} locale={locale} />
    <section className="rs-desk" aria-labelledby="v2-heading">
      <div className="rs-progress"><span>{t('Role Studio','تجربة الأدوار')} <b aria-hidden="true">/</b> 2027</span>
        <div className="v2-locale" aria-label={t('Language','اللغة')} role="group">{(['en','ar'] as const).map(code => <button type="button" key={code} lang={code}
          disabled={busy} aria-pressed={code === locale} onClick={() => patch('locale',code)}>{code === 'en' ? 'English' : 'العربية'}</button>)}</div>
        <StudioSoundtrack step={stage} quietMode={stage === 1 || stage === 3 || stage === 4 || stage === 5} locale={locale} />
      </div>
      <div className="rs-track" role="progressbar" aria-label={t('Rehearsal progress','تقدّم المناوبة')} aria-valuemin={0} aria-valuemax={7} aria-valuenow={stage+1} aria-valuetext={stageTitle}>
        {steps.map((item,index) => <span key={item[0]} className={index <= stage ? 'is-complete' : ''}/>)}
      </div>
      <div className="rs-step" key={[stage,moduleIndex,review].join('-')}>
        <p className="rs-kicker">{stage === 4 ? t('Team exercise','مهمة الفريق') + ' ' + (moduleIndex+1) + ' / 2' : t('Stage','المرحلة') + ' ' + (stage+1) + ' / 7'}</p>
        <h1 tabIndex={-1} ref={heading} id="v2-heading">{stageTitle}</h1>
        <fieldset className="v2-content" disabled={busy || conflict} aria-label={stageTitle}>
          {stage === 0 && <ConsentStage name={session.name} consent={draft.consent} set={value => patch('consent',value)} t={t}/>}
          {stage === 1 && <ProfileStage value={draft.profile} set={value => patch('profile',value)} t={t}/>}
          {stage === 2 && <TaskStage bank={bank} picks={draft.picks} set={value => patch('picks',value)} locale={locale} t={t}/>}
          {stage === 3 && <CoreStage bank={bank} core={draft.core} set={value => patch('core',value)} locale={locale} t={t}/>}
          {stage === 4 && module && <ModuleStage module={module} value={draft.modules[module.teamId] ?? emptyModule()}
            set={value => patch('modules',{ ...draft.modules,[module.teamId]:value })} locale={locale} t={t}/>}
          {stage === 5 && <CameraStage camera={draft.camera} set={value => patch('camera',value)} prompt={bank.modules[0]?.camera[locale] || ''} locale={locale} files={files} onFile={setFile} t={t}/>}
          {stage === 6 && !review && <PreferenceStage teams={bank.teams} value={draft.debrief} set={value => patch('debrief',value)} locale={locale} t={t}/>}
          {stage === 6 && review && <ReviewStage draft={draft} bank={bank} locale={locale} t={t} edit={changeStage}/>}
        </fieldset>
        {error && <p className="rs-error" role="alert">{error}</p>}
        {conflict && <button className="v2-link" type="button" disabled={busy} onClick={reloadSaved}>{t('Load saved rehearsal','تحميل النسخة المحفوظة')}</button>}
        <div className="rs-actions">
          {stage > 0 && <button type="button" className="rs-back" disabled={busy || conflict} onClick={previous}><ArrowLeft size={16} aria-hidden="true"/>{t('Back','السابق')}</button>}
          <button type="button" className="rs-primary" disabled={busy || conflict} onClick={advance}>{busy ? t('Saving…','جارٍ الحفظ…') : review ? t('Submit my shift','إرسال مناوبتي') : stage === 6 ? t('Review my shift','مراجعة مناوبتي') : stage === 0 ? t('Start my shift','بدء مناوبتي') : t('Continue','متابعة')}<ArrowRight size={16} aria-hidden="true"/></button>
        </div>
        {latest.revision > 0 && <p className="v2-save-note">{t('Completed stages are saved to your invitation.', 'تُحفظ المراحل المكتملة في رابط دعوتك.')}</p>}
      </div>
    </section>
  </div>;
}
