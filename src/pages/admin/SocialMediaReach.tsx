import { useId } from 'react';
import { SOCIAL_MEDIA_REACH_2025 as reach } from '../../content/socialMediaReach2025';
import theatre from '../../assets/moments/2025/theatre-night.webp';
import './SocialMediaReach.css';

export function SocialMediaReach() {
  const heading = useId();
  return <section className="p25-social-reach" aria-labelledby={heading}>
    <img className="p25-social-reach__photo" src={theatre} alt="" loading="lazy" decoding="async" />
    <div className="p25-social-reach__content">
      <h2 id={heading} tabIndex={-1}>{reach.title}</h2>
      <dl className="p25-social-reach__channels">
        {reach.channels.map(channel => <div key={channel.label}>
          <dt>{channel.label}</dt>
          <dd>{channel.value}</dd>
        </div>)}
      </dl>
      <p className="p25-social-reach__scope">{reach.scopeNote}</p>
      <p className="p25-social-reach__interactions">
        <strong>{reach.interactions.value}</strong>
        <span>{reach.interactions.label}</span>
      </p>
      <div className="p25-social-reach__points">
        {reach.columns.map(column => <ul key={column[0].title}>
          {column.map(point => <li key={point.title}>
            <span aria-hidden="true">x</span>
            <p><strong>{point.title}</strong>{' '}{point.body}</p>
          </li>)}
        </ul>)}
      </div>
    </div>
  </section>;
}
