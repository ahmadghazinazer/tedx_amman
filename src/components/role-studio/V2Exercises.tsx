import { useId, useState } from 'react';
import { Check, ChevronDown, Clock3, CornerUpRight, Headphones } from 'lucide-react';
import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';
import RadioCallPlayback from './RadioCallPlayback';
import { Judgment, RadioMessage, SelectField, WriteField, type Translate } from './V2Fields';
import type { V2Draft, V2Locale, V2ModuleAnswer } from './V2Types';

type BankModule = CandidateV2Bank['modules'][number];
type Action = 'handle' | 'delegate' | 'wait';
const actionLabels = { handle: ['I handle it now','أتولّاها الآن'], delegate: ['I hand it over','أحيلها إلى زميل'], wait: ['It can wait 15 minutes','يمكنها الانتظار ١٥ دقيقة'] } as const;

export function CoreStage({ bank, core, set, locale, t }: { bank: CandidateV2Bank; core: V2Draft['core']; set: (value: V2Draft['core']) => void; locale: V2Locale; t: Translate }) {
  const [drag, setDrag] = useState('');
  const [target, setTarget] = useState('');
  const panelPrefix = useId();
  function isAssigned(id: string) {
    const response = core.radio[id];
    return Boolean(response?.action && (response.action !== 'delegate' || response.owner));
  }
  const [openCall, setOpenCall] = useState(() => bank.core.issues.find(issue => !isAssigned(issue.id))?.id ?? bank.core.issues[0]?.id ?? '');
  const activeCall = ['A','B','C','D'].find(id => core.radio[id]?.action === 'handle');
  const assigned = bank.core.issues.filter(issue => isAssigned(issue.id)).length;
  const sorted = assigned === bank.core.issues.length;
  const routeIcons = { handle: Headphones, delegate: CornerUpRight, wait: Clock3 };
  const actionLabel = (action: Action) => t(actionLabels[action][0], actionLabels[action][1]);
  function assign(id: string, action: Action | '', owner?: string) {
    const radio = { ...core.radio };
    if (!action) delete radio[id];
    else radio[id] = { action, owner: action === 'delegate' ? (owner ?? radio[id]?.owner ?? '') : '' };
    set({ ...core, radio });
  }
  return <div className="v2-stack">
    <RadioMessage label={t('Duty radio · 4:10 p.m.', 'لاسلكي المناوبة · ٤:١٠ مساءً')}>{bank.core.setting[locale]}</RadioMessage>
    <section className="v2-dispatch" aria-label={t('Duty radio console','لوحة لاسلكي المناوبة')}>
      <header className="v2-dispatch-header"><h2>{t('Sort the four calls', 'صنّف النداءات الأربعة')}</h2>
        <span className="v2-dispatch-count" role="status">{assigned} / {bank.core.issues.length} {t('assigned','تم توجيهها')}</span>
      </header>
      <progress className="v2-dispatch-progress" value={assigned} max={bank.core.issues.length} aria-label={t('Calls assigned','النداءات الموجّهة')} />
      <p className="rs-detail">{t('Open a call, then choose where it goes. You can also drag a call onto a response.', 'افتح نداءً ثم اختر طريقة التعامل معه. يمكنك أيضاً سحب النداء إلى الاستجابة المناسبة.')}</p>
      <div className="v2-destinations">{(Object.keys(actionLabels) as Action[]).map(action => {
        const Icon = routeIcons[action];
        const calls = bank.core.issues.filter(issue => core.radio[issue.id]?.action === action);
        return <button type="button" key={action} data-over={target === action || undefined} aria-disabled={!openCall}
          aria-label={openCall ? t('Call ','النداء ') + openCall + ' · ' + actionLabel(action) : actionLabel(action)}
          onClick={() => { if (openCall) assign(openCall,action); }}
          onDragOver={event => { if (drag) { event.preventDefault(); setTarget(action); } }}
          onDragLeave={() => setTarget('')} onDrop={event => {
            event.preventDefault();
            if (drag) { assign(drag,action); setOpenCall(drag); setDrag(''); setTarget(''); }
          }}>
          <Icon size={17} aria-hidden="true" /><strong>{actionLabel(action)}</strong>
          <span className="v2-route-tags">{calls.map(issue => <b key={issue.id}>{issue.id}</b>)}</span>
        </button>;
      })}</div>
      <div className="v2-channel-list">{bank.core.issues.map(issue => {
        const id = issue.id;
        const selection = core.radio[id];
        const expanded = openCall === id;
        const status = selection?.action === 'delegate' && !selection.owner ? t('Choose a teammate','اختر زميلاً')
          : selection?.action ? actionLabel(selection.action) : t('Awaiting response','بانتظار الرد');
        return <section key={id} className="v2-call" data-open={expanded} data-assigned={isAssigned(id)} draggable
          onDragStart={event => { event.dataTransfer.setData('text/plain',id); event.dataTransfer.effectAllowed = 'move'; setDrag(id); }}
          onDragEnd={() => { setDrag(''); setTarget(''); }}>
          <h3><button type="button" aria-expanded={expanded} aria-controls={panelPrefix + id}
            onClick={() => setOpenCall(expanded ? '' : id)}>
            <b className="v2-channel-id" aria-label={t('Call ','النداء ') + id}>{id}</b>
            <span>{issue.text[locale]}<small>{isAssigned(id) && <Check size={13} aria-hidden="true" />}{status}</small></span>
            <ChevronDown className="v2-channel-chevron" size={17} aria-hidden="true" />
          </button></h3>
          <div className="v2-channel-controls" id={panelPrefix + id} hidden={!expanded}>
            {expanded && <RadioCallPlayback key={locale} locale={locale} prompt={issue.text[locale]} />}
            <SelectField label={t('Response to call ', 'الاستجابة للنداء ') + id} value={selection?.action ?? ''}
              placeholder={t('Choose a response','اختر استجابة')} onChange={action => assign(id,action as Action | '')}
              options={(Object.keys(actionLabels) as Action[]).map(option => ({ id:option, label:actionLabel(option) }))} />
            {selection?.action === 'delegate' && <SelectField label={t('Handoff owner for call ','المسؤول عن النداء ') + id}
              value={selection.owner} placeholder={t('Choose a teammate','اختر زميلاً')} onChange={owner => assign(id,'delegate',owner)}
              options={bank.core.owners.map(owner => ({ id: owner.id, label: owner.text[locale] }))} />}
          </div>
        </section>;
      })}</div>
    </section>
    {sorted && <div className="v2-followup">
      <RadioMessage label={t('Radio update · Two minutes later', 'مستجدّات اللاسلكي · بعد دقيقتين')}>{bank.core.followupContext[activeCall ?? 'none'][locale]}</RadioMessage>
      <Judgment question={bank.core.followup} value={core.judgment} change={judgment => set({ ...core, judgment })} locale={locale} t={t} />
    </div>}
    {sorted && <WriteField label={bank.core.handover[locale]} value={core.handover} max={300} hint={t('Up to 300 characters, in Arabic or English.', 'حتى ٣٠٠ حرف، بالعربية أو الإنجليزية.')} onChange={handover => set({ ...core,handover })} />}
  </div>;
}

export function ModuleStage({ module, value, set, locale, t }: { module: BankModule; value: V2ModuleAnswer; set: (v: V2ModuleAnswer) => void; locale: V2Locale; t: Translate }) {
  const { work } = module;
  const patch = (delta: Partial<V2ModuleAnswer['work']>) => set({ ...value, work: { ...value.work,...delta } });
  return <div className="v2-stack">{module.questions.map(q => <Judgment key={q.id} question={q} value={value.judgments[q.id]}
    change={answer => set({ ...value, judgments: { ...value.judgments, [q.id]:answer } })} locale={locale} t={t} />)}
    <section className="v2-inset v2-stack"><h2>{t('Work sample', 'مهمة تطبيقية')}</h2><p>{work.prompt[locale]}</p>
      {work.variants.length > 0 && <fieldset className="v2-group"><legend>{t('Choose a brief','اختر مهمة')}</legend>
        {work.variants.map(variant => <label key={variant.id} className="v2-check v2-line"><input type="radio" name={work.id + '-variant'}
          checked={value.work.variant === variant.id} onChange={() => patch({ variant:variant.id })} />{variant.text[locale]}</label>)}
      </fieldset>}
      {work.choices.length > 0 && <fieldset className="v2-group"><legend>{t('Who would you invite?', 'من تختار لدعوته؟')}</legend>
        {work.choices.map(choice => <label key={choice.id} className="v2-check v2-line"><input type="radio" name={work.id + '-choice'}
          checked={value.work.choice === choice.id} onChange={() => patch({choice:choice.id})} />{choice.text[locale]}</label>)}
      </fieldset>}
      <WriteField label={t('Your response','ردّك')} hint={t('Write in Arabic or English.', 'يمكنك الكتابة بالعربية أو الإنجليزية.')} value={value.work.text} onChange={text => patch({text})} rows={4} />
    </section>
  </div>;
}
