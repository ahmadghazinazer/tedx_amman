import { useState } from 'react';
import { BooleanChoice, CheckField, WriteField, type Translate } from './V2Fields';
import { skillOptions, type V2Draft, type V2Locale } from './V2Types';
import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';

export function ConsentStage({ name, consent, set, t }: { name: string; consent: V2Draft['consent']; set: (consent: V2Draft['consent']) => void; t: Translate }) {
  return <div className="v2-stack">
    <p className="rs-lede">{name ? t('Welcome, ', 'أهلاً ') + name + '. ' : ''}{t('Spend about 20 minutes working a shift at the Roman Theatre. Your decisions will help the team leads find a first assignment with you.', 'اقضِ نحو ٢٠ دقيقة في مناوبة بالمدرّج الروماني. تساعد قراراتك مسؤولي الفرق على اختيار مهمتك الأولى معك.')}</p>
    <div className="rs-brief"><h2>{t('Who sees your rehearsal?', 'من يطّلع على مشاركتك؟')}</h2>
      <p>{t('Authorized TEDxAmman reviewers can read your availability, task choices, answers and team preferences. Your progress is saved after each stage, so you can return using this invitation.', 'يستطيع مراجعو TEDxAmman المخوّلون الاطلاع على أوقات تفرّغك واختياراتك وإجاباتك والفرق التي تفضّلها. يُحفظ تقدّمك بعد كل مرحلة، ويمكنك العودة عبر رابط الدعوة نفسه.')}</p>
      <p>{t('To complete the rehearsal, share a photo for your private roster badge and a short video answer. Reviewers assess the content of your answer. Media is deleted 90 days after your placement is confirmed.', 'لإكمال المناوبة، شارك صورة لبطاقتك في سجلّ الفريق الداخلي وفيديو قصيراً تجيب فيه عن مهمتك. يقيّم المراجعون مضمون إجابتك. تُحذف الوسائط بعد ٩٠ يوماً من تأكيد انضمامك إلى الفريق.')}</p>
    </div>
    {consent.age === 'minor' && <div className="v2-inset"><h2>{t('Parent or guardian permission', 'موافقة ولي الأمر')}</h2>
      <p>{t('Ask a parent or guardian to read the information above and confirm with you. The camera starts switched off.', 'اطلب من ولي أمرك قراءة المعلومات أعلاه وتأكيد الموافقة معك. تبقى الكاميرا مغلقة تلقائياً.')}</p>
      <CheckField checked={consent.guardian} onChange={guardian => set({ ...consent, guardian })}>{t('I am the parent or guardian and give permission for this organizer to take part.', 'أنا وليّ الأمر وأوافق على مشاركة المنظّم أو المنظّمة في هذا التمرين.')}</CheckField>
    </div>}
    <CheckField checked={consent.accepted} onChange={accepted => set(consent.age === 'minor'
      ? { ...consent, accepted } : { accepted, age: accepted ? 'adult' : '', guardian: false })}>
      {consent.age === 'minor' ? t('I agree to share my rehearsal with the TEDxAmman review team.', 'أوافق على مشاركة إجاباتي مع فريق المراجعة في TEDxAmman.')
        : t('I agree to share my rehearsal with the TEDxAmman review team and confirm I am 18 or older.', 'أوافق على مشاركة إجاباتي مع فريق المراجعة في TEDxAmman وأؤكّد أن عمري ١٨ عاماً أو أكثر.')}
    </CheckField>
  </div>;
}

const toggleId = (items: string[], id: string) => items.includes(id) ? items.filter(item => item !== id) : [...items, id];
export function ProfileStage({ value, set, t }: { value: V2Draft['profile']; set: (profile: V2Draft['profile']) => void; t: Translate }) {
  const patch = (delta: Partial<typeof value>) => set({ ...value, ...delta });
  return <div className="v2-stack">
    <label className="rs-field"><span>{t('Hours you can give each week', 'كم ساعة يمكنك تخصيصها أسبوعياً؟')}</span>
      <input type="number" min="0" max="100" step="1" value={value.hours ?? ''} inputMode="numeric" onChange={event => patch({ hours: event.target.value === '' ? null : Number(event.target.value) })} />
    </label>
    <fieldset className="v2-group"><legend>{t('When are you available?', 'متى يمكنك المشاركة؟')}</legend><div className="v2-chips">
      {([['weekdayEvenings','Weekday evenings','مساء أيام الأسبوع'],['weekends','Weekends','عطلة نهاية الأسبوع'],['eventWeek','Event week','أسبوع المؤتمر']] as const).map(([key,en,ar]) => <CheckField key={key} checked={value[key]} onChange={v => patch({ [key]: v })}>{t(en,ar)}</CheckField>)}
    </div></fieldset>
    <fieldset className="v2-group"><legend>{t('Languages you work comfortably in', 'اللغات التي ترتاح للعمل بها')}</legend><div className="v2-chips">
      {[['ar','Arabic','العربية'],['en','English','الإنجليزية'],['other','Another language','لغة أخرى']].map(([id,en,ar]) => <CheckField key={id} checked={value.languages.includes(id)} onChange={() => patch({ languages: toggleId(value.languages,id) })}>{t(en,ar)}</CheckField>)}
    </div></fieldset>
    <BooleanChoice label={t('Have you organized with TEDxAmman before?', 'هل سبق أن شاركت في تنظيم TEDxAmman؟')} value={value.returning} onChange={returning => patch({ returning })} t={t} />
    <fieldset className="v2-group"><legend>{t('Skills you bring', 'المهارات التي يمكنك تقديمها')}</legend><div className="v2-chips">
      {skillOptions.map(([id,en,ar]) => <CheckField key={id} checked={value.skills.includes(id)} onChange={() => patch({ skills: toggleId(value.skills,id) })}>{t(en,ar)}</CheckField>)}
    </div></fieldset>
    <WriteField label={t('What do friends always ask you to help with?', 'بماذا يطلب أصدقاؤك مساعدتك عادةً؟')} value={value.help} onChange={help => patch({ help })} max={500} />
  </div>;
}

export function TaskStage({ bank, picks, set, locale, t }: { bank: CandidateV2Bank; picks: V2Draft['picks']; set: (picks: V2Draft['picks']) => void; locale: V2Locale; t: Translate }) {
  const [filter, setFilter] = useState<'all' | 'love' | 'avoid'>('all');
  const visibleCards = filter === 'all' ? bank.tasks : bank.tasks.filter(card => picks[filter].includes(card.id));
  function pick(id: string, kind: 'love' | 'avoid') {
    const other = kind === 'love' ? 'avoid' : 'love';
    set({ ...picks, [kind]: toggleId(picks[kind],id), [other]: picks[other].filter(item => item !== id) });
  }
  return <div className="v2-stack">
    <p className="rs-lede">{t('Choose five tasks you would love to own and two you would rather avoid. The teams behind your two avoid picks are excluded from automatic placement.', 'اختر خمس مهام تحب أن تتولّاها ومهمتين تفضّل تجنّبهما. تُستبعد الفرق المسؤولة عن هاتين المهمتين من اقتراح التوزيع التلقائي.')}</p>
    <div className="v2-pick-filters" role="group" aria-label={t('Filter task cards','تصفية بطاقات المهام')}>
      <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('All tasks','كل المهام')} <b>{bank.tasks.length}</b></button>
      <button type="button" aria-pressed={filter === 'love'} onClick={() => setFilter('love')}>{t('Would like', 'أرغب')} <b>{picks.love.length}/5</b></button>
      <button type="button" aria-pressed={filter === 'avoid'} onClick={() => setFilter('avoid')}>{t('Rather avoid', 'أفضّل تجنّبها')} <b>{picks.avoid.length}/2</b></button>
    </div>
    {!visibleCards.length && <p role="status" className="rs-detail">{t('This list is empty. Choose a card under All tasks.', 'هذه القائمة فارغة. اختر بطاقة من «كل المهام».')}</p>}
    <div className="v2-task-grid">{visibleCards.map(card => <fieldset key={card.id} className="v2-task" data-choice={picks.love.includes(card.id) ? 'love' : picks.avoid.includes(card.id) ? 'avoid' : undefined}>
      <legend>{card.text[locale]}</legend>
      <p className="rs-detail">{bank.teams.find(team => team.id === card.teamId)?.name[locale]}</p>
      <div className="v2-pair">{(['love','avoid'] as const).map(kind => <button type="button" key={kind}
        aria-label={(kind === 'love' ? t('Would like', 'أرغب') : t('Rather avoid', 'أفضّل تجنّبها')) + ' — ' + card.text[locale]} aria-pressed={picks[kind].includes(card.id)}
        disabled={!picks[kind].includes(card.id) && picks[kind].length >= (kind === 'love' ? 5 : 2)} onClick={() => pick(card.id,kind)}>
        {kind === 'love' ? t('Would like', 'أرغب') : t('Rather avoid', 'أفضّل تجنّبها')}
      </button>)}</div>
    </fieldset>)}</div>
  </div>;
}
