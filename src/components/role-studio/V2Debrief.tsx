import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';
import MediaCapture from './MediaCapture';
import { BooleanChoice, CheckField, SelectField, type Translate } from './V2Fields';
import { emptyModule, skillOptions, type V2Draft, type V2Locale } from './V2Types';

export function CameraStage({ camera, set, prompt, locale, files, onFile, t }: {
  camera: V2Draft['camera']; set: (value: V2Draft['camera']) => void; prompt: string; locale: V2Locale;
  files: Record<'photo' | 'video', File | null>; onFile: (kind: 'photo' | 'video', file: File | null) => void; t: Translate;
}) {
  function enable(enabled: boolean) {
    if (!enabled) { onFile('photo',null); onFile('video',null); }
    set({ ...camera, enabled, ...(!enabled && { photo:null, video:null }) });
  }
  return <div className="v2-stack">
    <div className="rs-brief"><h2>{t('Your prompt', 'مهمتك')}</h2><p>{prompt}</p></div>
    <p>{t('Add a roster photo and a video answering your prompt. Aim for 45–60 seconds. You can use your camera or choose files from your device.', 'أضف صورة لبطاقتك وفيديو تجيب فيه عن مهمتك خلال نحو ٤٥ إلى ٦٠ ثانية. يمكنك التصوير الآن أو اختيار ملفات من جهازك.')}</p>
    <CheckField checked={camera.enabled} onChange={enable}>{t('I agree to share my roster photo and video with the TEDxAmman review team.', 'أوافق على مشاركة صورة بطاقتي والفيديو مع فريق المراجعة في TEDxAmman.')}</CheckField>
    {camera.enabled && (['photo','video'] as const).map(kind => <section key={kind} className="rs-media v2-media-slot" data-ready={Boolean(camera[kind] || files[kind])}>
      <div className="v2-media-heading"><h2>{kind === 'photo' ? t('Private roster badge','صورة بطاقة الفريق الداخلية') : t('Video response','الإجابة المصوّرة')}</h2>
        <span className="v2-media-status" role="status">{camera[kind] ? t('Saved','محفوظ') : files[kind] ? t('Ready to save','جاهز للحفظ') : t('Required','مطلوب')}</span>
      </div>
      <p>{kind === 'photo'
        ? t('For your internal badge. Capture a photo here or upload a JPG or PNG up to 1 MB.', 'لبطاقتك الداخلية. التقط صورة هنا أو ارفع ملف JPG أو PNG بحجم أقصاه ١ ميغابايت.')
        : t('Record here or upload an MP4 or WebM up to 3 MB.', 'سجّل هنا أو ارفع ملف MP4 أو WebM بحجم أقصاه ٣ ميغابايت.')}</p>
      {camera[kind] && !files[kind] && <div className="v2-saved-media"><span>{t('Saved with your rehearsal.', 'محفوظ مع إجاباتك.')}</span>
        <button type="button" onClick={() => onFile(kind,null)}>{t('Remove attachment','إزالة المرفق')}</button></div>}
      <MediaCapture kind={kind} locale={locale} maxSeconds={60} value={files[kind]} onChange={file => onFile(kind,file)} />
    </section>)}
  </div>;
}

export function PreferenceStage({ teams, value, set, locale, t }: {
  teams: CandidateV2Bank['teams']; value: V2Draft['debrief']; set: (value: V2Draft['debrief']) => void; locale: V2Locale; t: Translate;
}) {
  const labels = [t('First choice','الخيار الأول'), t('Second choice','الخيار الثاني'), t('Third choice','الخيار الثالث')];
  const options = teams.map(team => ({ id:team.id, label:team.name[locale] }));
  return <div className="v2-stack"><p className="rs-lede">{t('Which teams would you choose after this rehearsal? Rank three different teams.', 'بعد تجربة المناوبة، ما الفرق التي ترغب في الانضمام إليها؟ رتّب ثلاثة فرق مختلفة.')}</p>
    <details className="v2-review"><summary>{t('Explore the teams and their roles', 'تعرّف على الفرق وأدوارها')}</summary>
      {teams.map(team => <section className="v2-team-mission" key={team.id}><h2>{team.name[locale]}</h2><p>{team.mission[locale]}</p><small>{team.subroles.map(role => role.name[locale]).join(' · ')}</small></section>)}
    </details>
    {labels.map((label,index) => <SelectField key={index} label={label} placeholder={t('Select a team', 'اختر فريقاً')} value={value.ranked[index] || ''}
      options={options.filter(team => !value.ranked.includes(team.id) || team.id === value.ranked[index])} onChange={id => {
        const ranked = Array.from({ length:3 }, (_,i) => i === index ? id : value.ranked[i] || ''); set({ ...value,ranked });
      }} />)}
    <SelectField label={t('A team you would like to learn from','فريق ترغب في التعلّم منه')} placeholder={t('Select a team','اختر فريقاً')} value={value.learn} options={options} onChange={learn => set({ ...value,learn })} />
    <BooleanChoice label={t('Would you like to lead a small squad?', 'هل ترغب في قيادة مجموعة صغيرة؟')} value={value.lead} onChange={lead => set({ ...value,lead })} t={t}/>
  </div>;
}

export function ReviewStage({ draft, bank, locale, t, edit }: { draft: V2Draft; bank: CandidateV2Bank; locale: V2Locale; t: Translate; edit: (stage: number) => void }) {
  const team = (id: string) => bank.teams.find(item => item.id === id)?.name[locale] ?? '';
  const task = (id: string) => bank.tasks.find(item => item.id === id)?.text[locale] ?? '';
  const yesNo = (value: boolean | null) => value ? t('Yes', 'نعم') : t('No', 'لا');
  const action = {handle:t('Handle now','أتولّاها الآن'),delegate:t('Handoff','أحيلها إلى زميل'),wait:t('Wait','يمكنها الانتظار')};
  function answer(q: CandidateV2Bank['core']['followup'], choice: string) { return q.options.find(option => option.id === choice)?.text[locale] ?? ''; }
  const blocks: { stage: number; label: string; lines: string[] }[] = [
    {stage:1,label:t('Availability and experience','التفرّغ والخبرة'),lines:[
      String(draft.profile.hours) + ' ' + t('hours per week','ساعة أسبوعياً'),
      [draft.profile.weekdayEvenings && t('Weekday evenings','مساء أيام الأسبوع'),draft.profile.weekends && t('Weekends','عطلة نهاية الأسبوع'),draft.profile.eventWeek && t('Event week','أسبوع المؤتمر')].filter(Boolean).join(' · '),
      t('Returning organizer','سبق أن شاركت في التنظيم') + ' · ' + yesNo(draft.profile.returning),
      draft.profile.languages.map(id => ({ar:t('Arabic','العربية'),en:t('English','الإنجليزية'),other:t('Another language','لغة أخرى')})[id]).join(' · '),
      skillOptions.filter(([id]) => draft.profile.skills.includes(id)).map(([,en,ar]) => t(en,ar)).join(' · '),draft.profile.help]},
    {stage:2,label:t('Work you would like','المهام التي ترغب بها'),lines:draft.picks.love.map(task)},
    {stage:2,label:t('Work you would rather avoid','المهام التي تفضّل تجنّبها'),lines:draft.picks.avoid.map(task)},
    {stage:3,label:t('Radio calls and handover','النداءات وتسليم المناوبة'),lines:[...bank.core.issues.map(issue => {
      const response = draft.core.radio[issue.id];
      const owner = bank.core.owners.find(item => item.id === response?.owner)?.text[locale];
      return [issue.text[locale],response && action[response.action],owner].filter(Boolean).join(' · ');
    }), t('Most effective','الأكثر فاعلية') + ' · ' + answer(bank.core.followup,draft.core.judgment.most),
    t('Least effective','الأقل فاعلية') + ' · ' + answer(bank.core.followup,draft.core.judgment.least), draft.core.handover]},
    ...bank.modules.map(module => {
      const responses = draft.modules[module.teamId] ?? emptyModule();
      return {stage:4,label:team(module.teamId),lines:[...module.questions.flatMap(q => [q.prompt[locale], t('Most effective','الأكثر فاعلية') + ' · ' + answer(q,responses.judgments[q.id]?.most), t('Least effective','الأقل فاعلية') + ' · ' + answer(q,responses.judgments[q.id]?.least)]),
        module.work.variants.find(v => v.id === responses.work.variant)?.text[locale] || '',module.work.choices.find(v => v.id === responses.work.choice)?.text[locale] || '',responses.work.text]};
    }),
    {stage:5,label:t('Introduction','تقديم نفسك'),lines:[draft.camera.photo ? t('Roster badge attached','أُرفقت صورة البطاقة') : '',draft.camera.video ? t('Video attached','أُرفق فيديو') : '',draft.camera.written]},
    {stage:6,label:t('Team preferences','تفضيلات الفرق'),lines:[draft.debrief.ranked.map((id,i) => (i+1) + '. ' + team(id)).join(' · '), t('Learn from','أتعلّم من') + ' · ' + team(draft.debrief.learn),t('Lead a squad','قيادة مجموعة') + ' · ' + yesNo(draft.debrief.lead)]},
  ];
  return <div className="v2-stack"><p className="rs-lede">{t('Review the work that will reach your team lead. You can edit any section before submitting.', 'راجع ما سيصل إلى مسؤول الفريق. يمكنك تعديل أي جزء قبل إرسال مشاركتك.')}</p>
    {blocks.map((block,i) => <details className="v2-review" key={i}><summary>{block.label}</summary>
      <ul>{block.lines.filter(Boolean).map((line,k) => <li key={k} dir="auto">{line}</li>)}</ul>
      <button className="v2-link" type="button" onClick={() => edit(block.stage)}>{t('Edit','تعديل')} · {block.label}</button>
    </details>)}
  </div>;
}
