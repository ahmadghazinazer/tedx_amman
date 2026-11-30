import { useId } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import type { AudienceModel2025 } from '../../content/audienceModel';
import {
  communityRows,
  summarizeCommunity,
  type CommunityDimension,
  type CommunitySelection,
} from '../../content/partnerCommunityFit';
import './PartnerCommunityFit.css';

const number = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const dimensions: { id: CommunityDimension; label: string }[] = [
  { id: 'affiliation', label: 'Affiliation' },
  { id: 'age', label: 'Age' },
  { id: 'geography', label: 'Geography' },
];

interface PartnerCommunityFitProps {
  model: AudienceModel2025;
  selection: CommunitySelection;
  onChange: (value: CommunitySelection) => void;
  onReset: () => void;
}

export default function PartnerCommunityFit({ model, selection, onChange, onReset }: PartnerCommunityFitProps) {
  const id = useId();
  const options = communityRows(model, selection.dimension);
  const { rows, count, share } = summarizeCommunity(model, selection);
  const rankedRows = [...rows].sort((first, second) => second.count - first.count);
  const groups = selection.dimension === 'affiliation' ? [
    { label: 'Students', rows: options.filter(row => row.id.startsWith('university-') || row.id === 'school') },
    { label: 'Non-student affiliations', rows: options.filter(row => row.id.startsWith('industry-')) },
  ] : [{ label: selection.dimension === 'age' ? 'Age groups' : 'Geographic groups', rows: options }];

  function toggleGroup(groupId: string, checked: boolean) {
    const ids = checked ? [...selection.ids, groupId] : selection.ids.filter(value => value !== groupId);
    onChange({ dimension: selection.dimension, ids });
  }

  return <section className="p25-community" aria-labelledby={id + '-title'}>
    <h3 id={id + '-title'}>Your selected community</h3>
    <div className="p25-community__totals" role="status" aria-atomic="true">
      <div>
        <strong>{number.format(count)}</strong>
        <span>Selected attendees</span>
      </div>
      <div>
        <strong>{percent.format(share)}</strong>
        <span>of all {number.format(model.total)} attendees</span>
      </div>
    </div>
    <div className="p25-community__track" aria-hidden="true">
      <span style={{ width: share * 100 + '%' }} />
    </div>
    <div className="p25-community__legend">
      <span><i aria-hidden="true" />Selected</span>
      <span><i aria-hidden="true" />Rest of audience · {number.format(model.total - count)}</span>
    </div>

    <details className="p25-community__editor">
      <summary>Edit groups <ChevronDown aria-hidden="true" size={17} /></summary>
      <fieldset className="p25-community__dimension">
        <legend>Group attendees by</legend>
        <div>
          {dimensions.map(dimension => <label key={dimension.id}>
            <input type="radio" name={id + '-dimension'} value={dimension.id}
              checked={selection.dimension === dimension.id}
              onChange={() => onChange({ dimension: dimension.id, ids: [] })} />
            <span>{dimension.label}</span>
          </label>)}
        </div>
      </fieldset>
      {groups.filter(group => group.rows.length > 0).map(group => <fieldset key={group.label} className="p25-community__options">
        <legend>{group.label}</legend>
        <div>
          {group.rows.map(row => <label key={row.id}>
            <input type="checkbox" checked={selection.ids.includes(row.id)}
              onChange={event => toggleGroup(row.id, event.currentTarget.checked)} />
            <span>{row.label}</span>
            <small>{number.format(row.count)}</small>
          </label>)}
        </div>
      </fieldset>)}
      <button className="p25-community__reset" type="button" onClick={onReset}>
        <RotateCcw aria-hidden="true" size={15} />Reset to sector suggestion
      </button>
    </details>

    {rows.length > 0 ? <div className="p25-community__breakdown">
      <h4>Selected groups</h4>
      <p>Each bar shows the group’s share of all {model.edition} attendees.</p>
      <ul>
        {rankedRows.map(row => {
          const groupShare = model.total > 0 ? row.count / model.total : 0;
          return <li key={row.id}>
            <div>
              <span>{row.label}</span>
              <span className="p25-community__bar-values">
                <strong>{number.format(row.count)}</strong> <span>({percent.format(groupShare)})</span>
              </span>
            </div>
            <div aria-hidden="true" className="p25-community__bar">
              <span style={{ width: groupShare * 100 + '%' }} />
            </div>
          </li>;
        })}
      </ul>
    </div> : <p className="p25-community__empty">Choose a group under <strong>Edit groups</strong> to see its share of the audience.</p>}
    <p className="p25-community__note">Each attendee counts once within the selected view.</p>
  </section>;
}
