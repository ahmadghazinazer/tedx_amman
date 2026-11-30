import { useState } from 'react';
import { Check, Clipboard, CornerDownLeft, Pin, Plus, Send, X } from 'lucide-react';
import type { ShiftView } from '../../../lib/role-studio-shift';

export interface DeskProps {
  view: ShiftView;
  locale: 'en' | 'ar';
  act: (move: string, value?: unknown) => Promise<unknown>;
}

export function DeskChat({ view, locale, act }: DeskProps) {
  const { moment } = view;
  const ar = locale === 'ar';
  const [hours, setHours] = useState('');
  const [choices, setChoices] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [agreed, setAgreed] = useState(false);
  const toggle = (id: string) =>
    setChoices((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  const send = (value: unknown) => act('send', value);
  const confirmation = (move: string, disabled: boolean, onClick: () => void, label?: string) => (
    <button className="shift-send" type="button" data-move={move} disabled={disabled} onClick={onClick}>
      {label ?? (ar ? 'إرسال الرد' : 'Send reply')}
      <Send size={16} aria-hidden="true" />
    </button>
  );
  const chips = (options: { id: string; label: { en: string; ar: string } }[]) => (
    <div className="shift-chips">
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          data-choice={o.id}
          aria-pressed={choices.includes(o.id)}
          onClick={() => toggle(o.id)}
        >
          {choices.includes(o.id) ? <Check size={15} /> : <Plus size={15} />} {o.label[locale]}
        </button>
      ))}
    </div>
  );
  if (moment.kind === 'welcome')
    return (
      <>
        <div className="shift-consent">
          <label>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            {ar
              ? 'عمري ١٨ سنة أو أكثر وأوافق على مشاركة مناوبتي مع فريق المراجعة.'
              : 'I am 18 or older and agree to share my shift with the review team.'}
          </label>
          <details>
            <summary>{ar ? 'من يشاهد إجاباتي؟' : 'Who sees my shift?'}</summary>
            <p>
              {ar
                ? 'يُراجع الفريق قراراتك وتوقيت تفاعلك والقرائن التي فتحتها. صورة البطاقة وفيديو الإجابة مطلوبان. تُقيّم الإجابة وفق مضمونها.'
                : 'The review team can see your decisions, active time and which clues you opened. Your private badge photo and video answer are required. Reviewers consider the content of your answer.'}
              {view.experience === 'shift-pilot' &&
                (ar
                  ? ' تحفظ هذه التجربة المحلية الملفات مؤقتاً.'
                  : ' This local pilot holds files temporarily.')}
            </p>
          </details>
        </div>
        {confirmation(
          'agree',
          !agreed,
          () => act('agree', { locale, accepted: true }),
          ar ? 'استلام المناوبة' : 'Pick up my shift',
        )}
      </>
    );
  if (moment.id === 'desk.hours') {
    const schedule = [
      { id: 'weekdayEvenings', label: { en: 'Weekday evenings', ar: 'مساء أيام الأسبوع' } },
      { id: 'weekends', label: { en: 'Weekends', ar: 'عطلة الأسبوع' } },
      { id: 'eventWeek', label: { en: 'Event week', ar: 'أسبوع المؤتمر' } },
    ];
    return (
      <>
        <label className="shift-hours">
          {ar ? 'ساعاتي بالأسبوع' : 'My hours per week'}
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </label>
        {chips(schedule)}
        {confirmation('send', !hours || !Number.isInteger(+hours) || +hours < 0 || +hours > 100, () =>
          send({ hours: +hours, ...Object.fromEntries(schedule.map((o) => [o.id, choices.includes(o.id)])) }),
        )}
      </>
    );
  }
  if (moment.id === 'desk.returning')
    return (
      <div className="shift-chips">
        {moment.options.map((o) => (
          <button type="button" data-choice={o.id} data-move={o.id} key={o.id} onClick={() => act(o.id)}>
            {o.label[locale]}
            <CornerDownLeft size={15} />
          </button>
        ))}
      </div>
    );
  if (moment.id === 'desk.help')
    return (
      <>
        <label className="shift-compose">
          <span>{ar ? 'رسالتك' : 'Your message'}</span>
          <textarea
            dir="auto"
            rows={2}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {confirmation('send', !text.trim(), () => send(text.trim()))}
      </>
    );
  return (
    <>
      {chips(moment.options)}
      {confirmation('send', moment.id === 'desk.languages' && !choices.length, () => send(choices))}
    </>
  );
}

export function JobBoard({ view, locale, act }: DeskProps) {
  const ar = locale === 'ar';
  const [love, setLove] = useState<string[]>([]);
  const [avoid, setAvoid] = useState<string[]>([]);
  const [dragged, setDragged] = useState('');
  const [filter, setFilter] = useState<'all' | 'love' | 'avoid'>('all');
  const change = (id: string, pile: 'love' | 'avoid') => {
    const current = pile === 'love' ? love : avoid;
    const update = pile === 'love' ? setLove : setAvoid;
    if (current.includes(id)) {
      update(current.filter((item) => item !== id));
      return;
    }
    if (current.length >= (pile === 'love' ? 5 : 2)) return;
    (pile === 'love' ? setAvoid : setLove)((other) => other.filter((item) => item !== id));
    update([...current, id]);
  };
  const tasks = view.moment.tasks ?? [];
  const visible = tasks.filter(
    (task) => filter === 'all' || (filter === 'love' ? love : avoid).includes(task.id),
  );
  const pileName = (pile: 'love' | 'avoid') =>
    pile === 'love' ? (ar ? 'إلي' : 'Mine') : ar ? 'مش إلي' : 'Pass';
  return (
    <>
      <div className="shift-trays" role="group" aria-label={ar ? 'عرض البطاقات' : 'Show cards'}>
        <button type="button" onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>
          <Clipboard size={16} />
          {ar ? 'الكل' : 'All'}
          <b>{tasks.length}</b>
        </button>
        {(['love', 'avoid'] as const).map((pile) => (
          <button
            type="button"
            key={pile}
            data-drop={pile}
            aria-pressed={filter === pile}
            onClick={() => setFilter(pile)}
            onDragOver={(e) => {
              if (dragged) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) change(dragged, pile);
              setDragged('');
            }}
          >
            {pile === 'love' ? <Pin size={16} /> : <X size={16} />} {pileName(pile)}{' '}
            <b>{pile === 'love' ? love.length + '/5' : avoid.length + '/2'}</b>
          </button>
        ))}
      </div>
      <div className="shift-board">
        {visible.map((task) => (
          <article
            draggable
            key={task.id}
            data-task={task.id}
            data-picked={love.includes(task.id) ? 'love' : avoid.includes(task.id) ? 'avoid' : undefined}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', task.id);
              setDragged(task.id);
            }}
            onDragEnd={() => setDragged('')}
          >
            <Pin size={14} aria-hidden="true" />
            <h3>{task.label[locale]}</h3>
            <div>
              {(['love', 'avoid'] as const).map((pile) => {
                const list = pile === 'love' ? love : avoid;
                return (
                  <button
                    type="button"
                    key={pile}
                    data-pile={pile}
                    aria-pressed={list.includes(task.id)}
                    disabled={!list.includes(task.id) && list.length >= (pile === 'love' ? 5 : 2)}
                    onClick={() => change(task.id, pile)}
                  >
                    {pileName(pile)}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </div>
      {!visible.length && (
        <p role="status">{ar ? 'اختر بطاقة من قائمة الكل.' : 'Pick a card from All to fill this pile.'}</p>
      )}
      <button
        data-move="claim"
        className="shift-send"
        type="button"
        disabled={love.length !== 5 || avoid.length !== 2}
        onClick={() => act('claim', { love, avoid })}
      >
        {ar ? 'ثبّت اختياراتي' : 'Pin my choices'} <Pin size={16} />
      </button>
    </>
  );
}

export function TeamDebrief({ view, locale, act }: DeskProps) {
  const ar = locale === 'ar';
  const [ranked, setRanked] = useState<string[]>([]);
  const [learn, setLearn] = useState('');
  const [lead, setLead] = useState<boolean | null>(null);
  const teams = view.moment.teams ?? [];
  const requested = Math.min(3, teams.length);
  return (
    <>
      {ranked.length > 0 && (
        <ol className="shift-ranks">
          {ranked.map((id, index) => (
            <li key={id}>
              <span>{teams.find((t) => t.id === id)?.label[locale]}</span>
              <button
                type="button"
                aria-label={ar ? 'حذف هذا الخيار' : 'Remove this choice'}
                onClick={() => {
                  setRanked(ranked.filter((_, i) => i !== index));
                  setLearn('');
                  setLead(null);
                }}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ol>
      )}
      {ranked.length < requested ? (
        <>
          <p>{ar ? 'اختر الفرق بالترتيب الذي تفضّله.' : 'Tap the teams in your preferred order.'}</p>
          <div className="shift-chips">
            {teams
              .filter((t) => !ranked.includes(t.id))
              .map((t) => (
                <button
                  type="button"
                  key={t.id}
                  data-choice={t.id}
                  onClick={() => setRanked([...ranked, t.id])}
                >
                  {t.label[locale]}
                </button>
              ))}
          </div>
        </>
      ) : (
        <>
          <p>{ar ? 'من أي فريق تحب أن تتعلّم؟' : 'Which team would you like to learn from?'}</p>
          <div className="shift-chips">
            {teams.map((t) => (
              <button
                type="button"
                key={t.id}
                data-choice={t.id}
                aria-pressed={learn === t.id}
                onClick={() => setLearn(t.id)}
              >
                {t.label[locale]}
              </button>
            ))}
          </div>
        </>
      )}
      {learn && (
        <>
          <p>{ar ? 'تحب تقود مجموعة صغيرة؟' : 'Would you like to lead a small crew?'}</p>
          <div className="shift-chips">
            {[true, false].map((y) => (
              <button
                type="button"
                key={String(y)}
                data-choice={y ? 'yes' : 'no'}
                aria-pressed={lead === y}
                onClick={() => setLead(y)}
              >
                {y ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No'}
              </button>
            ))}
          </div>
        </>
      )}
      {ranked.length === requested && (
        <button
          className="shift-send"
          type="button"
          disabled={!learn || lead === null}
          data-move="rank"
          onClick={() => act('rank', { ranked, learn, lead })}
        >
          {ar ? 'احفظ تفضيلاتي' : 'Save team preferences'}
          <Check size={16} />
        </button>
      )}
    </>
  );
}
