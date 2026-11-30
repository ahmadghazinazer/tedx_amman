import { Accessibility, FlagTriangleRight, MapPin, Mic2, UsersRound } from 'lucide-react';
import { useId, useState } from 'react';
import type { ShiftView } from '../../../lib/role-studio-shift';

const places = {
  gate: { x: 58, y: 110, en:'Gate', ar:'بوابة', icon:UsersRound },
  stage: { x: 180, y: 146, en:'Stage', ar:'المسرح', icon:Mic2 },
  terrace: { x: 191, y: 38, en:'Terraces', ar:'المدرّجات', icon:Accessibility },
  village: { x: 322, y: 91, en:'Village', ar:'القرية', icon:FlagTriangleRight },
} as const;
type Place = keyof typeof places;
function point(rx: number, ry: number, degree: number) {
  const rad = degree * Math.PI / 180;
  return [176 + rx*Math.cos(rad),152-ry*Math.sin(rad)].map(v => v.toFixed(1)).join(' ');
}
function tier(rx: number, ry: number, from: number, to: number) {
  return 'M' + point(rx,ry,from) + ' A' + rx + ' ' + ry + ' 0 0 0 ' + point(rx,ry,to);
}

export function TheatreFloorMap({ view, queue, busy, place }: { view: ShiftView; queue: number; busy: boolean; place: (spot: string, crewId: string) => void }) {
  const id = useId().replace(/:/g,'');
  const [selected,setSelected] = useState('');
  const [over,setOver] = useState('');
  const ar = view.locale === 'ar';
  const placing = view.moment.kind === 'place';
  const available=view.volunteers.filter(v=>!v.location);
  const volunteer=available.find(v=>v.id===selected)??available[0];
  const targets = new Set(view.moment.options.map(option => option.id));
  function placeAt(spot: string, crewId=volunteer?.id) {
    if (!busy && crewId && placing && targets.has(spot) && available.some(person=>person.id===crewId)) {
      setOver(''); place(spot,crewId);
    }
  }
  const label = (spot: Place) => spot === 'gate' ? (ar ? 'البوابة ' : 'Gate ') + view.gate : places[spot][view.locale];
  function targetAt(x: number,y: number) { return document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-location],[data-spot]')?.dataset; }
  return <div className="shift-map-block">
    <div className="shift-map-image" aria-label={ar ? 'خريطة المدرّج الروماني' : 'Roman Theatre map'}>
      <svg viewBox="0 0 360 176" className="shift-stonework" aria-hidden="true">
        <defs>
          <radialGradient id={id+'-ground'} cx=".42" cy=".71" r=".85"><stop stopColor="#584331"/><stop offset=".65" stopColor="#292620"/><stop offset="1" stopColor="#161818"/></radialGradient>
          <linearGradient id={id+'-stone'} x2="0" y2="1"><stop stopColor="#e3b778"/><stop offset=".45" stopColor="#947245"/><stop offset="1" stopColor="#ae804d"/></linearGradient>
          <pattern id={id+'-paving'} width="16" height="10" patternUnits="userSpaceOnUse"><path d="M0 0h16M0 5h16M5 0v5m8 0v5" fill="none" stroke="#ac8960" opacity=".095" strokeWidth=".8"/></pattern>
        </defs>
        <rect width="360" height="176" fill={'url(#'+id+'-ground)'}/><rect width="360" height="176" fill={'url(#'+id+'-paving)'}/>
        <g fill="none" stroke="#997857" opacity=".38"><path d="M-5 97 42 76 46 33 90 12 180 -8M265 -6 288 14 319 24 338 47 372 55M-5 130 26 118 64 123M277 169l32-28 46-1"/><path d="M296 127 303 108 344 109 339 132zM305 101l3-17 37 2-1 17M312 79l4-17 35 2-3 19" /></g>
        <path d="M30 151 A146 129 0 0 1 322 151 L290 151 A115 101 0 0 0 62 151Z" fill="#4f412e" opacity=".78"/>
        {[0,1,2,3,4,5,6].map(wedge => <g key={wedge} fill="none" strokeLinecap="round">
          {Array.from({length:15},(_,i) => <path key={i} d={tier(65+i*5.55,48+i*5.1,wedge*25+4,(wedge+1)*25+.6)}
            stroke={i===4||i===10 ? '#674e32' : 'url(#'+id+'-stone)'} strokeWidth={i===4||i===10 ? 3.2 : 2.6} opacity={.55+(i%3)*.14} />)}
        </g>)}
        <path d="M111 151a65 48 0 0 1 130 0" fill="none" stroke="#f1cb8a" strokeWidth="1.75"/>
        <path d="M139 141h76l9 12h-95z" fill="#805947" stroke="#d9aa7d"/><path d="m142 138 11-8h48l11 8z" fill="#4f352d"/>
        <g stroke="#e7ab76" strokeWidth=".9" opacity=".65" fill="#554130">{[133,147,161,175,189,203,217].map(x => <path key={x} d={'M'+x+' 153v9h8v-9m-8 2h8'}/>)}</g>
        <path d="M2 99 C23 84 33 85 49 99 S69 133 98 136" stroke="#eac99b" strokeDasharray="2 3" opacity=".35" fill="none"/>
        {Array.from({length:Math.min(38, Math.max(0,queue))},(_,i) => <circle className="shift-crowd-dot" key={i} cx={9+(i%13)*3.15} cy={99+Math.sin((i%13)/3)*4+Math.floor(i/13)*4.5} r={1.7} fill={i%4===0?'#f79a7e':'#ffdbac'} style={{animationDelay: -(i%6)*.32+'s'}}/>)}
        <g fill="#ffcc82">{[18,55,88,144,236,290,325,345].map((x,i)=><circle key={x} cx={x} cy={8+(i*13)%36} r={.65+(i%3)*.22}/>)}</g>
      </svg>
      {(Object.keys(places) as Place[]).map(spot => {
        const point=places[spot], Icon=point.icon, volunteers=view.volunteers.filter(v=>v.location===spot);
        const pin = <><Icon size={12} aria-hidden="true"/><span>{label(spot)}</span>{volunteers.length>0&&<b>{volunteers.length}</b>}</>;
        const style={left:(point.x/360*100)+'%',top:(point.y/176*100)+'%'};
        return placing && targets.has(spot) ? <button type="button" key={spot} data-location={spot} data-over={over===spot||undefined} className="shift-pin" style={style}
          disabled={busy} aria-label={(ar ? 'أرسل ' : 'Send ')+(volunteer?.name[view.locale]||'')+' · '+label(spot)} onClick={()=>placeAt(spot)}
          onDragOver={e=>{e.preventDefault();setOver(spot);}} onDragLeave={()=>setOver('')} onDrop={e=>{e.preventDefault();placeAt(spot,e.dataTransfer.getData('text/plain'));}}>{pin}</button>
          : <span key={spot} className="shift-pin" style={style}>{pin}</span>;
      })}
    </div>
    <div className="shift-map-line"><span><UsersRound size={12}/>{ar?'طابور البوّابة':'Gate queue'}</span><meter aria-label={ar?'طابور البوّابة':'Gate queue'} min={0} max={60} value={queue}/><b data-queue-count={queue}>{queue}</b></div>
    {!placing && view.volunteers.some(v=>v.location) && <ul className="shift-posts" aria-label={ar?'توزيع المتطوّعين':'Volunteer posts'}>{view.volunteers.filter(v=>v.location && v.location in places).map(v=><li key={v.id}><b>{v.name[view.locale]}</b> · {label(v.location as Place)}</li>)}</ul>}
    {placing && volunteer && <div className="shift-deploy">
      <div className="shift-volunteers">{view.volunteers.map(person => {
        const current = person.id === volunteer.id;
        return <button type="button" key={person.id} data-volunteer={person.id} aria-pressed={current} disabled={!!person.location || busy} draggable={!person.location && !busy}
          onDragStart={e=>{e.dataTransfer.setData('text/plain',person.id);e.dataTransfer.effectAllowed='move';setSelected(person.id);}} onDragEnd={()=>setOver('')}
          onClick={()=>setSelected(person.id)} onPointerDown={e=>{if(e.pointerType==='touch'&&!person.location){e.currentTarget.setPointerCapture(e.pointerId);setSelected(person.id);}}}
          onPointerMove={e=>{if(e.pointerType==='touch'&&e.currentTarget.hasPointerCapture(e.pointerId)){const hit=targetAt(e.clientX,e.clientY);setOver(hit?.location??hit?.spot??'');}}}
          onPointerUp={e=>{if(e.pointerType==='touch'&&e.currentTarget.hasPointerCapture(e.pointerId)){const hit=targetAt(e.clientX,e.clientY);e.currentTarget.releasePointerCapture(e.pointerId);if(hit?.location || hit?.spot) placeAt(hit.location??hit.spot!,person.id);setOver('');}}}>
          <span className="shift-initial">{person.name[view.locale].slice(0,1)}</span><span>{person.name[view.locale]}<small>{person.location && (person.location in places) ? label(person.location as Place) : current ? (ar?'جاهز للإرسال':'Ready') : (ar?'على اللاسلكي':'On radio')}</small></span>
        </button>;
      })}</div>
      <p>{ar ? 'اختَر متطوّعاً ثم اضغط على وجهته، أو اسحبه إلى الخريطة.' : 'Choose a volunteer, then tap a destination or drag them onto the map.'}</p>
      <div className="shift-spots">{view.moment.options.map(option=><button type="button" key={option.id} data-spot={option.id} data-move={option.id} disabled={busy} onClick={()=>placeAt(option.id)}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();placeAt(option.id,e.dataTransfer.getData('text/plain'));}}><MapPin size={13} aria-hidden="true"/>{option.label[view.locale]}</button>)}</div>
    </div>}
  </div>;
}
