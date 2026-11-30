import { useId } from 'react';

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const points = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

interface ComparisonProps {
  audienceShare: number;
  hasGroups: boolean;
  value: string;
  sponsorPercent?: number;
  onChange: (value: string) => void;
}

export default function PartnerCommunityComparison({ audienceShare, hasGroups, value, sponsorPercent, onChange }: ComparisonProps) {
  const id = useId();
  const invalid = value !== '' && sponsorPercent === undefined;
  const gap = sponsorPercent === undefined ? null : Math.round((audienceShare * 100 - sponsorPercent) * 100) / 100;
  const bars = [
    { label: 'TEDxAmman 2025', share: audienceShare },
    { label: 'Sponsor community', share: sponsorPercent === undefined ? undefined : sponsorPercent / 100 },
  ];

  return <section className="p25-compare" aria-labelledby={id}>
    <h3 id={id}>Compare with the sponsor’s community</h3>
    {hasGroups ? <>
      <p>What share of the sponsor’s community belongs to these same groups?</p>
      <label htmlFor={id + '-input'}>Sponsor-reported share <span>(optional)</span></label>
      <div className="p25-compare__input">
        <input type="number" id={id + '-input'} min="0" max="100" step="any" inputMode="decimal"
          value={value} onChange={event => onChange(event.currentTarget.value)}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? id + '-error' : undefined} />
        <span aria-hidden="true">%</span>
      </div>
      {invalid && <p className="p25-compare__error" id={id + '-error'}>Enter a percentage from 0 to 100.</p>}
      <dl className="p25-compare__chart">
        {bars.map(bar => <div key={bar.label}>
          <dt>{bar.label}</dt>
          <dd>
            <strong>{bar.share === undefined ? 'Awaiting input' : percent.format(bar.share)}</strong>
            <span className="p25-compare__track" data-empty={bar.share === undefined} aria-hidden="true">
              {bar.share !== undefined && <i style={{ width: bar.share * 100 + '%' }} />}
            </span>
          </dd>
        </div>)}
      </dl>
      <p className="p25-compare__result" role="status">{gap !== null && (gap === 0
        ? 'The two communities have the same share at this precision.'
        : <>These groups made up <strong>{points.format(Math.abs(gap))} percentage {Math.abs(gap) === 1 ? 'point' : 'points'} {gap > 0 ? 'more' : 'less'}</strong> of the TEDxAmman audience.</>)}</p>
    </> : <p>Select at least one group to compare the two communities.</p>}
  </section>;
}
