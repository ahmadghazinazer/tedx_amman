import { useEffect, useRef, type ReactNode } from 'react';
import { Radio } from 'lucide-react';
import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';
import type { V2Judgment, V2Locale } from './V2Types';

export type Translate = (en: string, ar: string) => string;

export function CheckField({ children, checked, onChange }: { children: ReactNode; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="v2-check"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span>{children}</span></label>;
}

export function BooleanChoice({ label, value, onChange, t }: { label: string; value: boolean | null; onChange: (value: boolean) => void; t: Translate }) {
  return <fieldset className="v2-group"><legend>{label}</legend><div className="v2-pair">
    {([true, false] as const).map(answer => <label key={String(answer)} className="v2-check">
      <input type="radio" name={label} checked={answer === value} onChange={() => onChange(answer)} />
      {answer ? t('Yes', 'نعم') : t('No', 'لا')}
    </label>)}
  </div></fieldset>;
}

export function WriteField({ label, value, onChange, max = 1600, hint, rows = 3 }: {
  label: string; value: string; onChange: (text: string) => void; max?: number; hint?: string; rows?: number;
}) {
  return <label className="rs-field"><span>{label}</span>{hint && <small className="rs-detail">{hint}</small>}
    <textarea dir="auto" maxLength={max} value={value} rows={rows} onChange={event => onChange(event.target.value)} />
  </label>;
}

export function RadioMessage({ label, children }: { label: string; children: ReactNode }) {
  return <aside className="rs-message"><span className="rs-message-source"><Radio aria-hidden="true" size={18} />{label}
    <span className="rs-radio-signal" aria-hidden="true"><i/><i/><i/><i/><i/></span></span><p>{children}</p></aside>;
}

export function Judgment({ question, value, change, locale, t }: {
  question: CandidateV2Bank['core']['followup']; value?: V2Judgment; change: (answer: V2Judgment) => void; locale: V2Locale; t: Translate;
}) {
  const answer = value ?? { most: '', least: '' };
  const field = useRef<HTMLFieldSetElement>(null);
  const priorMs = useRef(value?.elapsedMs ?? 0);
  const visibleSince = useRef<number | null>(null);
  useEffect(() => {
    if (!field.current || typeof IntersectionObserver === 'undefined') return;
    let visible = false;
    function updateClock() {
      if (visibleSince.current !== null) {
        priorMs.current += performance.now() - visibleSince.current;
        visibleSince.current = null;
      }
      if (visible && !document.hidden) visibleSince.current = performance.now();
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; updateClock(); });
    observer.observe(field.current);
    document.addEventListener('visibilitychange', updateClock);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange',updateClock); visibleSince.current = null; };
  },[]);
  function elapsedMs() {
    return Math.min(86400000, Math.round(priorMs.current + (visibleSince.current === null ? 0 : performance.now()-visibleSince.current)));
  }
  return <fieldset ref={field} className="v2-group v2-judgment"><legend>{question.prompt[locale]}</legend>
    <p className="rs-detail">{t('Choose one most effective and one least effective response.', 'اختر ردّين مختلفين، الأكثر فاعلية والأقل فاعلية.')}</p>
    {question.options.map(option => <div key={option.id} className="v2-option">
      <span>{option.text[locale]}</span><div className="v2-pair">
        {(['most', 'least'] as const).map(direction => {
          const other = direction === 'most' ? 'least' : 'most';
          const label = direction === 'most' ? t('Most effective', 'الأكثر فاعلية') : t('Least effective', 'الأقل فاعلية');
          return <label key={direction} className="v2-check">
            <input type="radio" name={question.id + direction} value={option.id} aria-label={label + ' — ' + option.text[locale]}
              checked={answer[direction] === option.id}
              onChange={() => change({ ...answer, elapsedMs: elapsedMs(), [direction]: option.id, [other]: answer[other] === option.id ? '' : answer[other] })} />{label}
          </label>;
        })}
      </div>
    </div>)}
  </fieldset>;
}

export function SelectField({ label, value, options, placeholder, onChange }: {
  label: string; value: string; options: { id: string; label: string }[]; placeholder: string; onChange: (value: string) => void;
}) {
  return <label className="rs-field"><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)}>
    <option value="">{placeholder}</option>{options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></label>;
}
