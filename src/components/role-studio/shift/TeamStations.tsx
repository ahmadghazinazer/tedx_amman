import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Feather,
  Handshake,
  Headphones,
  MapPinned,
  MessagesSquare,
  Radio,
  Send,
} from 'lucide-react';
import type { DeskProps } from './ShiftDesk';
import './TeamStations.css';

const icons = {
  curation: Headphones,
  partnerships: Handshake,
  swat: MapPinned,
  social: Feather,
  cx: MessagesSquare,
};
const IconFor = (id: string) => icons[id as keyof typeof icons] ?? Radio;

export function DeskRoute({ view, locale, act }: DeskProps) {
  const ar = locale === 'ar',
    desks = view.moment.desks ?? [];
  const [route, setRoute] = useState([desks[0]?.id, desks[1]?.id]);
  const [editing, setEditing] = useState(0);
  const [avoided, setAvoided] = useState<string[]>([]);
  function choose(id: string) {
    const next = [...route];
    if (next[1 - editing] === id) next[1 - editing] = next[editing];
    next[editing] = id;
    setRoute(next);
    setEditing(1 - editing);
  }
  return (
    <div className="shift-stations">
      <div
        className="shift-itinerary"
        role="group"
        aria-label={ar ? 'المكتبان المقترحان' : 'Your suggested desks'}
      >
        {route.map((id, index) => (
          <button
            type="button"
            key={index}
            className="shift-stop"
            aria-pressed={editing === index}
            onClick={() => setEditing(index)}
          >
            <small>
              {index === 0 ? (ar ? 'المكتب الأول' : 'First desk') : ar ? 'المكتب الثاني' : 'Second desk'}
            </small>
            <strong>{desks.find((d) => d.id === id)?.label[locale]}</strong>
          </button>
        ))}
      </div>
      <p>
        {ar
          ? 'اضغط على مكتب فوق لتغيّره، وبعدين اختَر فريقه.'
          : 'Tap a desk above to edit it, then choose its team.'}
      </p>
      <div className="shift-team-list">
        {desks.map((d) => {
          const Icon = IconFor(d.id),
            position = route.indexOf(d.id);
          return (
            <button
              key={d.id}
              type="button"
              data-team={d.id}
              disabled={avoided.includes(d.id)}
              aria-pressed={position === editing}
              onClick={() => choose(d.id)}
            >
              <Icon size={21} />
              <span>
                <strong>{d.label[locale]}</strong>
                <small>{d.hint?.[locale]}</small>
                {position >= 0 && <em>{d.reason[locale]}</em>}
              </span>
              {position >= 0 && <b aria-label={ar ? 'ترتيب المكتب' : 'Desk order'}>{position + 1}</b>}
            </button>
          );
        })}
      </div>
      <details className="shift-avoid">
        <summary>{ar ? 'في فرق ما بدّك تشتغل فيها؟' : 'Any teams you want to avoid?'}</summary>
        {desks
          .filter((d) => !route.includes(d.id))
          .map((d) => (
            <label key={d.id}>
              <input
                type="checkbox"
                checked={avoided.includes(d.id)}
                onChange={(e) =>
                  setAvoided(e.target.checked ? [...avoided, d.id] : avoided.filter((id) => id !== d.id))
                }
              />
              {d.label[locale]}
            </label>
          ))}
      </details>
      <button
        type="button"
        className="shift-send"
        data-move="choose"
        onClick={() => act('choose', { primary: route[0], exploration: route[1], avoided })}
      >
        {ar ? 'بلّش مناوبتي الأولى' : 'Start my first desk'}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}

export function DeskStation({ view, locale, act }: DeskProps) {
  const { moment } = view,
    ar = locale === 'ar';
  const [active, setActive] = useState(0);
  const [picks, setPicks] = useState<string[]>(['', '']);
  const [dragging, setDragging] = useState('');
  const [choice, setChoice] = useState(moment.options.length === 1 ? moment.options[0].id : '');
  const [text, setText] = useState('');
  const board = moment.board;
  function assign(id: string, position: number) {
    if (!board?.cards.some((card) => card.id === id)) return;
    const next = [...picks];
    const previous = next.indexOf(id);
    if (previous !== -1) next[previous] = next[position];
    next[position] = id;
    setPicks(next);
    setActive(1 - position);
    setDragging('');
  }
  if (board)
    return (
      <div className="shift-stations" data-board>
        <dl className="shift-desk-sources">
          {board.sources.map((item) => (
            <div key={item.name.en}>
              <dt>{item.name[locale]}</dt>
              <dd>{item.body[locale]}</dd>
            </div>
          ))}
        </dl>
        <p>
          {ar
            ? 'اضغط على خانة وبعدين على بطاقة، أو اسحب البطاقة لمكانها.'
            : 'Tap a slot and then a card, or drag a card into place.'}
        </p>
        <div className="shift-itinerary" role="group" aria-label={ar ? 'خانات الترتيب' : 'Assignment slots'}>
          {board.slots.map((label, i) => (
            <button
              type="button"
              key={i}
              className="shift-stop"
              data-slot={i}
              data-dragging={!!dragging}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              onDragOver={(e) => {
                if (dragging) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging) assign(dragging, i);
              }}
            >
              <small>{label[locale]}</small>
              <strong>
                {board.cards.find((c) => c.id === picks[i])?.label[locale] ??
                  (ar ? 'اختَر بطاقة' : 'Choose a card')}
              </strong>
            </button>
          ))}
        </div>
        <div
          className="shift-team-list"
          role="group"
          aria-label={ar ? 'البطاقات المتاحة' : 'Available cards'}
        >
          {board.cards.map((card) => (
            <button
              type="button"
              key={card.id}
              data-card={card.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', card.id);
                setDragging(card.id);
              }}
              onDragEnd={() => setDragging('')}
              aria-pressed={picks.includes(card.id)}
              onClick={() => assign(card.id, active)}
            >
              <ClipboardCheck size={19} />
              <span>{card.label[locale]}</span>
              {picks.includes(card.id) && <Check size={16} />}
            </button>
          ))}
        </div>
        <button
          className="shift-send"
          data-move="assign"
          type="button"
          disabled={picks.some((id) => !id)}
          onClick={() => act('assign', picks)}
        >
          {ar ? 'أرسل الترتيب للفريق' : 'Send the board to the crew'}
          <Send size={16} />
        </button>
      </div>
    );
  if (moment.kind === 'reply')
    return (
      <div className="shift-team-list">
        {moment.options.map((o) => (
          <button type="button" key={o.id} data-move={o.id} onClick={() => act(o.id)}>
            <MessagesSquare size={17} />
            <span>{o.label[locale]}</span>
            <ArrowRight size={16} />
          </button>
        ))}
      </div>
    );
  return (
    <div className="shift-stations">
      {moment.options.length > 1 && (
        <div className="shift-team-list">
          {moment.options.map((o) => (
            <button
              type="button"
              data-choice={o.id}
              key={o.id}
              aria-pressed={choice === o.id}
              onClick={() => setChoice(o.id)}
            >
              {o.label[locale]}
            </button>
          ))}
        </div>
      )}
      <label className="shift-work-label">
        {ar ? 'رسالتك للفريق' : 'Your message to the team'}
        <textarea
          dir="auto"
          rows={4}
          maxLength={1200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button
        className="shift-send"
        type="button"
        data-submit
        disabled={!text.trim() || !choice}
        onClick={() => act(choice, text.trim())}
      >
        {ar ? 'سلّم الشغل' : 'Hand over the work'}
        <Send size={16} />
      </button>
    </div>
  );
}
