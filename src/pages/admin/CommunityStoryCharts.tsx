import { useId, useState, type ReactNode } from 'react';
import type { AudienceModel2025, AudienceModelRow } from '../../content/audienceModel';
import audiencePhoto from '../../assets/moments/2025/audience-smiles.webp';
import { DistinguishedGuestPhoto } from './DistinguishedGuestPhoto';
import './CommunityStoryCharts.css';

export type CommunityChartChapter = 'campus' | 'industries' | 'reach';

const count = new Intl.NumberFormat('en');
const rate = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const sum = (rows: readonly AudienceModelRow[]) => rows.reduce((total, row) => total + row.count, 0);
const share = (value: number, total: number) => total > 0 ? value / total : 0;
const ranked = (rows: readonly AudienceModelRow[]) => [...rows].sort((a, b) => b.count - a.count);

function StoryHeading({ title, children }: { title: string; children: ReactNode }) {
  return <header className="p25-chapter__heading">
    <h2 tabIndex={-1}>{title}</h2>
    <p>{children}</p>
  </header>;
}

function RankedChart({ rows, total, label, selected, onSelect }: {
  rows: readonly AudienceModelRow[];
  total: number;
  label: string;
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  return <ul className={'p25-chapter__ranks' + (onSelect ? ' is-interactive' : '')} aria-label={label}>
    {ranked(rows).map(row => {
      const value = share(row.count, total);
      const content = <>
        <span className="p25-chapter__rank-label">{row.label}</span>
        <span className="p25-chapter__rank-numbers"><b>{count.format(row.count)}</b><span>{rate.format(value)}</span></span>
        <span className="p25-chapter__rank-track" aria-hidden="true"><i style={{ width: value * 100 + '%' }} /></span>
      </>;
      return <li key={row.id}>{onSelect
        ? <button type="button" aria-pressed={row.id === selected} onClick={() => onSelect(row.id)}>{content}</button>
        : <div>{content}</div>}</li>;
    })}
  </ul>;
}

function CampusChapter({ model }: { model: AudienceModel2025 }) {
  const [view, setView] = useState<'universities' | 'schools'>('universities');
  const universities = sum(model.universities);
  const schools = sum(model.schools);
  const students = universities + schools;
  const universityView = view === 'universities';
  const group = universityView ? 'university students' : 'Grade 11–12 students';
  const selectedTotal = universityView ? universities : schools;
  const rows = model[view];
  const techCampuses = model.universities.filter(row => ['psut', 'gju', 'htu'].includes(row.id));
  const largestSchool = ranked(model.schools)[0];
  const chartId = useId();
  return <section className="p25-chapter p25-chapter--campus" aria-label="Student communities">
    <StoryHeading title="Where students came from">
      <strong>{count.format(students)} students</strong> made up {rate.format(share(students, model.total))} of everyone at TEDxAmman.
    </StoryHeading>
    <div className="p25-chapter__grid">
      <div className="p25-chapter__data">
        <div className="p25-chapter__tabs" role="group" aria-label="Student group">
          <button type="button" aria-controls={chartId} aria-pressed={universityView} onClick={() => setView('universities')}>Universities</button>
          <button type="button" aria-controls={chartId} aria-pressed={!universityView} onClick={() => setView('schools')}>Schools</button>
        </div>
        <div id={chartId}>
          <h3>{universityView ? 'University affiliations' : 'School affiliations'}</h3>
          <p className="p25-chapter__caption">Headcount and share of {count.format(selectedTotal)} {group}.</p>
          <RankedChart rows={rows} total={selectedTotal} label={universityView ? 'University student distribution' : 'School student distribution'} />
        </div>
      </div>
      <aside className="p25-chapter__photo-panel">
        <img src={audiencePhoto} loading="lazy" decoding="async" alt="Audience members smiling at TEDxAmman 2025" />
        <div className="p25-chapter__photo-copy">
          <h3>The student audience</h3>
          <dl className="p25-chapter__student-totals">
            <div><dt>University</dt><dd>{count.format(universities)}</dd></div>
            <div><dt>Grades 11–12</dt><dd>{count.format(schools)}</dd></div>
          </dl>
          {universityView && techCampuses.length === 3 && <p>PSUT, GJU and HTU together accounted for {count.format(sum(techCampuses))} university students.</p>}
          {!universityView && largestSchool && <p>{largestSchool.label} was the largest school group, with {count.format(largestSchool.count)} students.</p>}
        </div>
      </aside>
    </div>
  </section>;
}

function IndustryChapter({ model, initialIndustry = 'technology' }: { model: AudienceModel2025; initialIndustry?: string }) {
  const [selectedId, setSelectedId] = useState(initialIndustry);
  const selected = model.industries.find(row => row.id === selectedId) ?? model.industries[0];
  const total = sum(model.industries);
  const combined = sum(model.industries.filter(row => row.id === 'technology' || row.id === 'finance'));
  const employers = ranked(selected?.organizations ?? []);
  const detailRows = (rows: AudienceModelRow[]) => rows.map(row => <li key={row.id}><span>{row.label}</span><b>{count.format(row.count)}</b></li>);
  return <section className="p25-chapter p25-chapter--industry" aria-label="Industry communities">
    <StoryHeading title="The sectors represented">
      Technology, telecom and financial services accounted for <strong>{rate.format(share(combined, total))} of the non-student audience.</strong>
    </StoryHeading>
    <div className="p25-chapter__grid">
      <div className="p25-chapter__data">
        <h3>Sector affiliations</h3>
        <p className="p25-chapter__caption">Share of {count.format(total)} non-students. Select a sector to see its affiliations.</p>
        <RankedChart rows={model.industries} total={total} label="Non-student sector affiliations" selected={selected?.id} onSelect={setSelectedId} />
      </div>
      {selected && <aside className="p25-chapter__industry-detail" aria-label="Selected sector">
        <h3>{selected.label}</h3>
        <strong className="p25-chapter__large">{count.format(selected.count)}</strong>
        <p>attendees · {rate.format(share(selected.count, model.total))} of the full audience</p>
        <div key={selected.id} className="p25-chapter__orgs">
          {selected.id === 'other-guests' ? <p>The report groups these guests together without identifying individual organisations.</p> : <>
            <h4>Reported affiliations</h4>
            <ul>{detailRows(employers.slice(0, 4))}</ul>
            {employers.length > 4 && <details>
              <summary>Show {employers.length - 4} more</summary>
              <ul>{detailRows(employers.slice(4))}</ul>
            </details>}
          </>}
        </div>
      </aside>}
    </div>
  </section>;
}

function ReachChapter({ model }: { model: AudienceModel2025 }) {
  const abroad = sum(model.international);
  const jordan = model.geography.find(row => row.id === 'jordan');
  const regional = model.international.find(row => row.id === 'mena');
  const remaining = ranked(model.international.filter(row => row.id !== 'mena'));
  const roles = model.vip.flatMap(group => group.roles);
  const corporate = ranked(model.vip.find(group => group.id === 'corporate')?.roles ?? []);
  const civic = roles.filter(row => row.id === 'ambassadors' || row.id === 'ministers');
  return <section className="p25-chapter p25-chapter--reach" aria-label="Geographic reach and leadership">
    <StoryHeading title="Jordan and the wider region">
      <strong>{count.format(abroad)} attendees</strong> were reported across {count.format(model.namedForeignCountries)} countries outside Jordan.
    </StoryHeading>
    <div className="p25-chapter__grid">
      <div className="p25-chapter__data">
        <h3>Where attendees came from</h3>
        <p className="p25-chapter__caption">Share of all {count.format(model.total)} attendees.</p>
        <div className="p25-chapter__origin-bar" aria-hidden="true"><i style={{ width: share(abroad, model.total) * 100 + '%' }} /></div>
        <dl className="p25-chapter__geography">
          {jordan && <div><dt>Jordan</dt><dd>{count.format(jordan.count)} <span>{rate.format(share(jordan.count, model.total))}</span></dd></div>}
          <div><dt>International</dt><dd>{count.format(abroad)} <span>{rate.format(share(abroad, model.total))}</span></dd></div>
        </dl>
        {regional && <div className="p25-chapter__region">
          <strong>{count.format(regional.count)}</strong>
          <div><h4>UAE, Qatar, Iraq and Saudi Arabia</h4><p>Combined, these countries accounted for {rate.format(share(regional.count, abroad))} of the international audience.</p></div>
        </div>}
        {remaining.length > 0 && <details className="p25-chapter__countries"><summary>Other international locations · {count.format(sum(remaining))} attendees</summary>
          <ul>{remaining.map(row => <li key={row.id}><span>{row.label}</span><b>{count.format(row.count)}</b></li>)}</ul>
        </details>}
      </div>
      <aside className="p25-chapter__leaders">
        <h3>Leadership in the room</h3>
        <div className="p25-chapter__leader-layout">
          <DistinguishedGuestPhoto />
          <div>
            <dl className="p25-chapter__role-stats">{corporate.map(row => <div key={row.id}><dt>{row.label}</dt><dd>{count.format(row.count)}</dd></div>)}</dl>
            <dl className="p25-chapter__civic">{civic.map(row => <div key={row.id}><dt>{row.label}</dt><dd>{count.format(row.count)}</dd></div>)}</dl>
          </div>
        </div>
      </aside>
    </div>
  </section>;
}

export function CommunityStoryCharts({ chapter, model, initialIndustry }: { chapter: CommunityChartChapter; model: AudienceModel2025; initialIndustry?: string }) {
  if (chapter === 'campus') return <CampusChapter model={model} />;
  if (chapter === 'industries') return <IndustryChapter key={initialIndustry} model={model} initialIndustry={initialIndustry} />;
  return <ReachChapter model={model} />;
}
