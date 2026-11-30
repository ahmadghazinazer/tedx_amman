import { useId, useRef, useState } from 'react';
import type { AudienceIndustry, AudienceModel2025, AudienceModelRow } from '../../content/audienceModel';
import { PARTNER_PRESENTATION_2025, type AudienceDimensionId, type PartnerSectorId } from '../../content/partnerPresentation2025';
import { AudienceSourceNote } from './AudienceSourceNote';
import { DistinguishedGuestPhoto } from './DistinguishedGuestPhoto';
import './AudienceChart.css';
import './AudienceReportSections.css';

const number = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactPercent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const palette = ['#fa796e', '#9cc6ef', '#dabb85', '#baafe8', '#abb9ba', '#93c5a6', '#db97b4', '#d1a58f', '#919caa'];
const countFor = (rows: readonly AudienceModelRow[], id: string) => rows.find(row => row.id === id)?.count ?? 0;
const sum = (rows: readonly AudienceModelRow[]) => rows.reduce((total, row) => total + row.count, 0);
const formatShare = (count: number, total: number) => total > 0 ? percent.format(count / total) : '—';

type Figure = { label: string; count: number; context: string };

function modelFigures(model: AudienceModel2025) {
  const universities = sum(model.universities);
  const schools = sum(model.schools);
  const nonStudents = sum(model.industries);
  const executives = countFor(model.vip.find(group => group.id === 'corporate')?.roles ?? [], 'executives');
  const ceos = countFor(model.vip.find(group => group.id === 'corporate')?.roles ?? [], 'ceos');
  const young = countFor(model.age, 'age-18-24') + countFor(model.age, 'age-25-34');
  const adults = young + countFor(model.age, 'age-35-44');
  const tech = countFor(model.industries, 'technology');
  const finance = countFor(model.industries, 'finance');
  const consulting = countFor(model.industries, 'consulting');
  const travel = countFor(model.industries, 'travel');
  const agencies = countFor(model.industries, 'un-agencies');
  const technologyUniversities = sum(model.universities.slice(0, 3));

  const share = (label: string, count: number, total: number, group = 'of event'): Figure => ({
    label, count, context: formatShare(count, total) + ' ' + group,
  });
  const event = (label: string, count: number) => share(label, count, model.total);
  const industry = (label: string, count: number) => share(label, count, nonStudents, 'of non-students');
  return {
    university: event('University students', universities),
    school: event('Grade 11–12 students', schools),
    students: event('All students', universities + schools),
    nonStudents: event('Non-student attendees', nonStudents),
    namedAffiliations: industry('Named organizational affiliations', nonStudents - countFor(model.industries, 'other-guests')),
    tech: industry('Tech & telecom affiliates', tech),
    finance: industry('Banking & finance affiliates', finance),
    consulting: industry('Consulting & professional services', consulting),
    travel: industry('Travel & aviation affiliates', travel),
    agencies: industry('UN agency affiliates', agencies),
    international: event('International attendees', sum(model.international)),
    ceos: event('Company CEOs', ceos),
    executives: event('Executive-level attendees', executives),
    young: event('Aged 18–34', young),
    adults: event('Aged 18–44', adults),
    aged16To44: event('Aged 16–44', adults + countFor(model.age, 'age-16-17')),
    aged45To70: event('Aged 45–70', countFor(model.age, 'age-45-70')),
    technologyUniversities: share('Three leading campus groups', technologyUniversities, universities, 'of university students'),
    topCampus: event(model.universities[0]?.label ?? 'Largest campus group', model.universities[0]?.count ?? 0),
    topSchools: share('Three leading school groups', sum(model.schools.slice(0, 3)), schools, 'of school students'),
    educationAndTech: event('Students + technology & telecom affiliates', universities + schools + tech),
    technologyAndFinance: industry('Technology, telecom & finance', tech + finance),
    technologyFinanceConsulting: industry('Technology, finance & consulting', tech + finance + consulting),
  };
}

const sectorMetrics: Record<PartnerSectorId, readonly (keyof ReturnType<typeof modelFigures>)[]> = {
  general: ['educationAndTech', 'international'],
  education: ['university', 'school'],
  finance: ['students', 'finance', 'executives'],
  fintech: ['young', 'tech'],
  technology: ['technologyUniversities', 'tech'],
  telecommunications: ['students', 'young'],
  'professional-services': ['consulting', 'executives'],
  mobility: ['international', 'travel'],
  development: ['students', 'agencies'],
  b2b: ['ceos', 'executives', 'international'],
  international: ['international', 'travel'],
};

function HighlightGrid({ metrics }: { metrics: readonly Figure[] }) {
  return <dl className="p25-highlights" data-card-count={metrics.length}>
    {metrics.map(metric => <div key={metric.label}>
      <dt>{metric.label}</dt>
      <dd>{number.format(metric.count)}<span>{metric.context}</span></dd>
    </div>)}
  </dl>;
}

function Distribution({ rows, total, stacked = false, radial = false, selectedId, onSelect }: {
  rows: readonly AudienceModelRow[];
  total: number;
  stacked?: boolean;
  radial?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const [selection, setSelection] = useState<string | null>(null);
  const active = rows.find(row => row.id === (selectedId === undefined ? selection : selectedId));
  const segments = rows.map((row, index) => ({
    ...row,
    color: palette[index % palette.length],
    share: total > 0 ? Math.max(0, Math.min(100, row.count / total * 100)) : 0,
  }));
  const colors = segments.map(row => active && active.id !== row.id
    ? `color-mix(in srgb, ${row.color} 42%, #18171a)`
    : row.color);
  const sharedTrack = stacked || radial;
  let consumed = 0;
  const stops = radial ? segments.flatMap((row, index) => {
    if (!row.share || consumed >= 100) return [];
    const start = consumed;
    consumed = Math.min(100, start + row.share);
    return `${colors[index]} ${start}% ${consumed}%`;
  }) : [];
  if (radial && consumed < 100) stops.push(`#37333a ${consumed}% 100%`);

  return <div className={radial ? 'p25-distribution p25-distribution--radial' : 'p25-distribution'}>
    {stacked && !radial && <div className="p25-stacked" aria-hidden="true">
      {segments.map((row, index) => <span key={row.id} style={{ width: row.share + '%', background: colors[index] }} />)}
    </div>}
    <div className="p25-distribution__body">
      {radial && <div className="p25-distribution__ring" aria-hidden="true" style={{
        backgroundImage: `radial-gradient(circle closest-side, #18171a 71%, transparent 72%), conic-gradient(${stops.join(', ')})`,
      }}>
        <strong>{number.format(active?.count ?? total)}</strong>
        <span>{active ? formatShare(active.count, total) : 'Attendees'}</span>
      </div>}
      <ul className={sharedTrack ? 'p25-stacked-legend' : 'p25-chart-rows'}>
        {segments.map(row => <li key={row.id}>
          <button type="button" className="p25-distribution__row" aria-pressed={active?.id === row.id}
            onClick={() => {
              const next = active?.id === row.id ? null : row.id;
              if (selectedId === undefined) setSelection(next);
              onSelect?.(next);
            }}>
            <span className="p25-chart-point">
              <span className="p25-chart-label">{sharedTrack && <i aria-hidden="true" style={{ background: row.color }} />}{row.label}</span>
              <strong>{number.format(row.count)}</strong>
              <span className="p25-chart-share">{formatShare(row.count, total)}</span>
            </span>
            {!sharedTrack && <span className="p25-bar" aria-hidden="true">
              <span style={{ width: row.share + '%', background: row.color }} />
            </span>}
          </button>
        </li>)}
      </ul>
    </div>
    <div className="p25-distribution__selection" role="status">
      {active && <p><strong>{active.label}</strong><span>{number.format(active.count)} of {number.format(total)} attendees · {formatShare(active.count, total)}</span></p>}
    </div>
  </div>;
}

function BreakdownTable({ title, label, rows, shares, totalLabel = 'Total' }: {
  title: string;
  label: string;
  rows: readonly AudienceModelRow[];
  shares: readonly { label: string; total: number }[];
  totalLabel?: string;
}) {
  const total = sum(rows);
  const wide = shares.length > 1;
  return <div className={wide ? 'p25-table-frame p25-table-frame--wide' : 'p25-table-frame'}>
    {wide && <p className="p25-table-hint">Scroll the table to see all columns.</p>}
    <div className="p25-table-scroll" tabIndex={wide ? 0 : undefined} role={wide ? 'region' : undefined}
      aria-label={wide ? title + ' table' : undefined}>
      <table className="p25-data-table">
        <caption className="sr-only">{title}</caption>
        <thead><tr>
          <th scope="col">{label}</th>
          <th scope="col">Attendees</th>
          {shares.map(share => <th key={share.label} scope="col">{share.label}</th>)}
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <th scope="row">{row.label}</th>
          <td>{number.format(row.count)}</td>
          {shares.map(share => <td key={share.label}>{formatShare(row.count, share.total)}</td>)}
        </tr>)}</tbody>
        <tfoot><tr>
          <th scope="row">{totalLabel}</th>
          <td>{number.format(total)}</td>
          {shares.map(share => <td key={share.label}>{formatShare(total, share.total)}</td>)}
        </tr></tfoot>
      </table>
    </div>
  </div>;
}

export function AudienceModelOverview({ model }: { model: AudienceModel2025 }) {
  const figures = modelFigures(model);
  const overviewHeading = useId();
  const female = countFor(model.gender, 'female');
  const composition = [
    { id: 'university', label: 'University students', count: figures.university.count },
    { id: 'school', label: 'Grade 11–12 students', count: figures.school.count },
    { id: 'non-students', label: 'Non-student audience', count: figures.nonStudents.count },
  ];
  const topSectors = model.industries.filter(row => row.id !== 'other-guests')
    .sort((a, b) => b.count - a.count).slice(0, 3);
  const sectorMix = [
    ...topSectors,
    { id: 'remaining', label: 'All other affiliations and guests', count: figures.nonStudents.count - sum(topSectors) },
  ];
  const metrics = [
    { label: 'Students', share: formatShare(figures.students.count, model.total), detail: `${number.format(figures.students.count)} of all attendees` },
    { label: 'Technology & telecom', share: compactPercent.format(figures.tech.count / figures.nonStudents.count), detail: `${number.format(figures.tech.count)} of ${number.format(figures.nonStudents.count)} non-students · ${formatShare(figures.tech.count, model.total)} of the full audience` },
    { label: 'International reach', share: formatShare(figures.international.count, model.total), detail: `${number.format(figures.international.count)} of all attendees` },
    { label: 'Female representation', share: formatShare(female, model.total), detail: `${number.format(female)} of all attendees` },
  ];

  return <section className="p25-statistics p25-executive" aria-labelledby={overviewHeading}>
    <dl className="p25-executive__kpis">
      {metrics.map(metric => <div key={metric.label}>
        <dt>{metric.label}</dt>
        <dd><strong>{metric.share}</strong><span>{metric.detail}</span></dd>
      </div>)}
    </dl>
    <div className="p25-overview-insights">
      <section className="p25-chart-card">
        <h3 id={overviewHeading}>Audience composition</h3>
        <p className="p25-stat-note">Share of all {number.format(model.total)} attendees.</p>
        <Distribution rows={composition} total={model.total} radial />
        <details className="p25-inline-details">
          <summary>Detailed audience composition</summary>
          <BreakdownTable title="Detailed audience composition" label="Primary group" rows={model.primary}
            shares={[{ label: 'Share of audience', total: model.total }]} />
          <p className="p25-stat-note">{model.notes.primary}</p>
        </details>
      </section>
      <section className="p25-chart-card">
        <h3>Inside the non-student audience</h3>
        <p className="p25-stat-note">The three largest sectors accounted for {formatShare(sum(topSectors), figures.nonStudents.count)} of the {number.format(figures.nonStudents.count)} non-student attendees.</p>
        <Distribution rows={sectorMix} total={figures.nonStudents.count} stacked />
      </section>
    </div>
  </section>;
}

export function PartnerAudienceHighlights({ model, sector }: { model: AudienceModel2025; sector: PartnerSectorId }) {
  const figures = modelFigures(model);
  return <section className="p25-fit-evidence" aria-label="Audience figures for the selected industry">
    <h3>Relevant audience figures</h3>
    <HighlightGrid metrics={sectorMetrics[sector].map(id => figures[id])} />
    <p className="p25-stat-note">The same attendee can appear in multiple groups.</p>
  </section>;
}

export function AudienceBreakdown({ model, dimension }: { model: AudienceModel2025; dimension: AudienceDimensionId }) {
  const internationalHeading = useId();
  const breakdown = {
    age: { rows: model.age, note: model.notes.age },
    gender: { rows: model.gender, note: model.notes.gender },
    profession: { rows: model.industries, note: model.notes.industries },
    location: { rows: model.geography, note: '' },
    interests: null,
  }[dimension];
  if (!breakdown) return null;
  const chartTotal = dimension === 'profession' ? sum(model.industries) : model.total;
  const figures = modelFigures(model);

  return <>
    <Distribution rows={breakdown.rows} total={chartTotal} stacked={dimension === 'gender' || dimension === 'location'} />
    <p className="p25-stat-note">Share of {number.format(chartTotal)} {dimension === 'profession' ? 'non-students' : 'attendees'}. Percentages are rounded.</p>
    {breakdown.note && <p className="p25-stat-note">{breakdown.note}</p>}
    {dimension === 'age' && <>
      <HighlightGrid metrics={[figures.young, figures.adults, figures.aged16To44, figures.aged45To70]} />
      <details className="p25-inline-details">
        <summary>Grade 11–12 age breakdown</summary>
        <BreakdownTable title="Grade 11–12 age breakdown" label="Age" rows={model.schoolAgeAllocation}
          shares={[{ label: 'Share of school students', total: sum(model.schools) }]} />
      </details>
    </>}
    {dimension === 'location' && <section className="p25-international" aria-labelledby={internationalHeading}>
      <h3 id={internationalHeading}>International participation</h3>
      <p><strong>{number.format(sum(model.international))}</strong> attendees from outside Jordan · {model.namedForeignCountries} named foreign countries</p>
      <BreakdownTable title="Detailed international participation" label="Country or group" rows={model.international} totalLabel="International total"
        shares={[{ label: 'Share of international', total: sum(model.international) }, { label: 'Share of event', total: model.total }]} />
    </section>}
  </>;
}

export function EducationBreakdown({ model, continuous = false }: { model: AudienceModel2025 | null; continuous?: boolean }) {
  const [segment, setSegment] = useState<'universities' | 'schools'>('universities');
  const university = segment === 'universities';
  const headingId = useId();
  return <section className="p25-statistics p25-report" aria-labelledby={headingId}>
    <p className="p25-eyebrow">Education demographics</p>
    <h2 id={headingId} tabIndex={-1}>University &amp; school students.</h2>
    {model && <>
      {continuous ? <div className="p25-education-panels">
        <EducationSegment model={model} segment="universities" continuous />
        <EducationSegment model={model} segment="schools" continuous />
      </div> : <>
        <div className="p25-control-group" role="group" aria-label="Education breakdown">
          <button type="button" aria-pressed={university} onClick={() => setSegment('universities')}>Universities</button>
          <button type="button" aria-pressed={!university} onClick={() => setSegment('schools')}>Schools</button>
        </div>
        <EducationSegment model={model} segment={segment} />
      </>}
      <details className="p25-inline-details">
        <summary>Combined educational audience</summary>
        <BreakdownTable title="Combined educational audience" label="Institution" rows={[...model.universities, ...model.schools]}
          shares={[{ label: 'Share of event', total: model.total }]} totalLabel="Total student population" />
      </details>
    </>}
  </section>;
}

function EducationSegment({ model, segment, continuous = false }: {
  model: AudienceModel2025;
  segment: 'universities' | 'schools';
  continuous?: boolean;
}) {
  const university = segment === 'universities';
  const rows = model[segment];
  const total = sum(rows);
  const figures = modelFigures(model);
  const label = university ? 'University' : 'School';
  const title = university ? 'University student demographics' : 'Grade 11–12 school demographics';
  const headingId = useId();
  return <section className={continuous ? 'p25-education-segment' : undefined} aria-labelledby={headingId}>
    {continuous && <h3 id={headingId}>{title}</h3>}
    <HighlightGrid metrics={university ? [figures.university, figures.technologyUniversities, figures.topCampus] : [figures.school, figures.topSchools]} />
    <div className="p25-report-grid">
      <section className="p25-chart-card">
        {!continuous && <h3 id={headingId}>{title}</h3>}
        <p className="p25-stat-note">Calculated share within the {university ? 'university' : 'school'} group.</p>
        <Distribution rows={rows} total={total} />
      </section>
      <section className="p25-chart-card">
        {continuous ? <h4>Institution breakdown</h4> : <h3>Institution breakdown</h3>}
        <BreakdownTable title={title} label={label} rows={rows}
          shares={[{ label: 'Share of ' + (university ? 'university students' : 'school students'), total }, { label: 'Share of event', total: model.total }]} />
      </section>
    </div>
    <p className="p25-stat-note">{university ? model.notes.education : model.notes.schools}</p>
  </section>;
}

export function IndustryBreakdown({ model, initialIndustry, continuous = false }: {
  model: AudienceModel2025 | null;
  initialIndustry: string;
  continuous?: boolean;
}) {
  const headingId = useId();
  return <section className="p25-statistics p25-report" aria-labelledby={headingId}>
    <p className="p25-eyebrow">Employers &amp; organizations</p>
    <h2 id={headingId} tabIndex={-1}>Corporate &amp; technology audience.</h2>
    {model && <>
      <IndustrySummary model={model} />
      <IndustryDirectory model={model} initialIndustry={initialIndustry} continuous={continuous} />
      <p className="p25-stat-note">{model.notes.industries}</p>
    </>}
  </section>;
}

function normalizeEmployerSearch(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function IndustryDirectory({ model, initialIndustry, continuous }: {
  model: AudienceModel2025;
  initialIndustry: string;
  continuous: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(initialIndustry);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const nonStudents = sum(model.industries);
  const normalizedQuery = normalizeEmployerSearch(query);
  const terms = normalizedQuery ? normalizedQuery.split(' ') : [];
  const searching = terms.length > 0;
  const matches = searching ? model.industries.flatMap(sector => {
    const sectorName = normalizeEmployerSearch(`${sector.id} ${sector.label}`);
    const organizations = sector.organizations.filter(organization => {
      const searchable = `${sectorName} ${normalizeEmployerSearch(organization.label)}`;
      return terms.every(term => searchable.includes(term));
    });
    return organizations.length ? [{ ...sector, organizations }] : [];
  }) : [];
  const matchingEntries = matches.reduce((total, sector) => total + sector.organizations.length, 0);
  const matchingSector = matches.length === 1 ? matches[0].id : null;
  const chartSelection = searching ? matchingSector : expanded;

  function selectSector(id: string | null) {
    const next = searching ? id ?? chartSelection : id;
    if (!continuous && !next) return;
    setQuery('');
    setExpanded(next);
    if (continuous && next) {
      requestAnimationFrame(() => document.getElementById(`${headingId}-${next}`)?.scrollIntoView({ block: 'nearest' }));
    }
  }

  return <div className="p25-report-grid p25-industry-directory">
    <section className="p25-chart-card">
      <h3>Industry distribution</h3>
      <p className="p25-stat-note">Shares of {number.format(nonStudents)} non-student attendees. Select a sector to see its entries.</p>
      <Distribution rows={model.industries} total={nonStudents} selectedId={chartSelection} onSelect={selectSector} />
    </section>
    <section className={`p25-chart-card${continuous ? ' p25-employer-directory' : ''}`} aria-labelledby={headingId}>
      <h3 id={headingId}>Organizations by industry</h3>
      <p className="p25-stat-note" id={`${headingId}-source`}>Organizations are listed by attendee affiliation.</p>
      <div className="p25-employer-search" role="search" aria-label="Employer directory">
        <label htmlFor={`${headingId}-search`}>Find an employer or sector</label>
        <div className="p25-employer-search__controls">
          <input ref={searchRef} id={`${headingId}-search`} type="search" autoComplete="off"
            value={query} onChange={event => setQuery(event.target.value)} placeholder="e.g. Aviation"
            aria-describedby={`${headingId}-source`} />
          {query && <button type="button" onClick={() => {
            setQuery('');
            searchRef.current?.focus();
          }}>Clear search</button>}
        </div>
      </div>
      <p className="p25-employer-search__status" role="status">{searching && (matchingEntries
        ? `${number.format(matchingEntries)} ${matchingEntries === 1 ? 'matching entry' : 'matching entries'} in ${matches.length} ${matches.length === 1 ? 'sector' : 'sectors'}.`
        : 'No employers or sectors match your search.')}</p>
      {searching ? <>
        {matchingEntries > 0 && <EmployerSearchResults sectors={matches} model={model} nonStudents={nonStudents} />}
      </> : continuous ? <>
        {model.industries.map(row => <details key={row.id} open={expanded === row.id}
          onToggle={event => {
            const open = event.currentTarget.open;
            setExpanded(current => open ? row.id : current === row.id ? null : current);
          }}>
          <summary id={`${headingId}-${row.id}`}>
            <span>{row.label}</span><strong>{number.format(row.count)} <small>{formatShare(row.count, nonStudents)}</small></strong>
          </summary>
          <div className="p25-employer-directory__detail"><IndustryOrganizations model={model} selected={row.id} /></div>
        </details>)}
        <details className="p25-inline-details">
          <summary>Other corporate &amp; institutional representation</summary>
          <IndustryOrganizations model={model} selected="other-organizations" />
        </details>
      </> : <>
        <label className="p25-industry-selector">Industry breakdown
          <select value={expanded ?? initialIndustry} onChange={event => selectSector(event.target.value)}>
            {model.industries.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
            <option value="other-organizations">Other corporate &amp; institutional representation</option>
          </select>
        </label>
        <IndustryOrganizations model={model} selected={expanded ?? initialIndustry} />
      </>}
    </section>
  </div>;
}

function EmployerSearchResults({ sectors, model, nonStudents }: {
  sectors: AudienceIndustry[];
  model: AudienceModel2025;
  nonStudents: number;
}) {
  return <>
    <table className="p25-data-table p25-employer-results">
      <caption className="sr-only">Employer and sector search results</caption>
      <thead><tr>
        <th scope="col">Organization</th>
        <th scope="col">Attendees</th>
        <th scope="col">Share of non-students</th>
      </tr></thead>
      {sectors.map(sector => <tbody key={sector.id}>
        <tr className="p25-employer-results__sector"><th scope="rowgroup" colSpan={3}>
          {sector.label}<small>{number.format(sector.count)} attendees in sector · {formatShare(sector.count, nonStudents)} of non-students</small>
        </th></tr>
        {sector.organizations.map(row => <tr key={row.id}>
          <th scope="row">{row.label}</th>
          <td>{number.format(row.count)}</td>
          <td>{formatShare(row.count, nonStudents)}</td>
        </tr>)}
      </tbody>)}
    </table>
    {sectors.some(sector => sector.id === 'consulting') && <>
      <p className="p25-stat-note">{model.notes.consulting}</p>
      <a className="p25-source" href={model.partnershipPolicy.url} target="_blank" rel="noopener noreferrer">{model.partnershipPolicy.label}</a>
    </>}
  </>;
}

function IndustrySummary({ model }: { model: AudienceModel2025 }) {
  const figures = modelFigures(model);
  return <HighlightGrid metrics={[figures.nonStudents, figures.tech, figures.namedAffiliations, figures.technologyAndFinance, figures.technologyFinanceConsulting]} />;
}

function IndustryOrganizations({ model, selected }: { model: AudienceModel2025; selected: string }) {
  const sector = model.industries.find(row => row.id === selected);
  const nonStudents = sum(model.industries);
  if (!sector) {
    const rows = model.industries.filter(row => !['technology', 'finance', 'consulting'].includes(row.id)).flatMap(row => row.organizations);
    return <BreakdownTable title="Other corporate and institutional representation" label="Organization or sector" rows={rows}
      shares={[{ label: 'Share of non-students', total: nonStudents }]} />;
  }

  const note = selected === 'technology' ? model.notes.technology
    : selected === 'finance' ? model.notes.finance
      : selected === 'consulting' ? model.notes.consulting : null;
  return <>
    <p className="p25-industry-total"><strong>{number.format(sector.count)}</strong> affiliates <span>{formatShare(sector.count, nonStudents)} of non-students · {formatShare(sector.count, model.total)} of event</span></p>
    <BreakdownTable title={sector.label + ' organizations'} label="Organization" rows={sector.organizations}
      shares={[{ label: 'Share of non-students', total: nonStudents }]} />
    {note && <p className="p25-stat-note">{note}</p>}
    {selected === 'consulting' && <a className="p25-source" href={model.partnershipPolicy.url} target="_blank" rel="noopener noreferrer">{model.partnershipPolicy.label}</a>}
    {selected === 'technology' && <details className="p25-inline-details">
      <summary>Technology sectors represented</summary>
      <dl className="p25-tech-focus">
        {model.technologyFocus.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.organizations}</dd><dd>{row.opportunity}</dd></div>)}
      </dl>
    </details>}
  </>;
}

export function DistinguishedGuests({ model }: { model: AudienceModel2025 | null }) {
  const titleId = useId();
  return <section className="p25-statistics p25-vip" aria-labelledby={titleId}>
    <h2 id={titleId} tabIndex={-1}>Leadership &amp; distinguished guests.</h2>
    <div className="p25-vip__layout">
      <DistinguishedGuestPhoto />
      <div className="p25-vip__details">
        <article className="p25-leadership-evidence">
          <h3>Published 2025 participation</h3>
          <p>PSUT reported participation by TED leaders Kelly Stoetzel and Will Daves. Its report also names ministers Sami Smeirat and Mohammed Al Momani at the opening.</p>
          <a className="p25-source" href={PARTNER_PRESENTATION_2025.sources.psut.url} target="_blank" rel="noopener noreferrer">PSUT post-event report</a>
        </article>
        {model && <>
          <h3 className="p25-leadership-model-title">Leadership roles</h3>
          <div className="p25-vip-grid">
            {model.vip.map(group => <section key={group.id}>
              <h3>{group.label}</h3>
              <dl>{group.roles.map(role => <div key={role.id}>
                <dt>{role.label}</dt>
                <dd>{number.format(role.count)}<span>{formatShare(role.count, model.total)} of event</span></dd>
              </div>)}</dl>
            </section>)}
          </div>
        </>}
      </div>
    </div>
  </section>;
}

export function AudienceMethodology({ model }: { model: AudienceModel2025 | null }) {
  const titleId = useId();
  return <section className="p25-statistics p25-report" aria-labelledby={titleId}>
    <h2 id={titleId} tabIndex={-1}>Methodology</h2>
    {model && <>
      <AudienceSourceNote className="p25-stat-note" reportPeriod={model.reportPeriod} />
      <p className="p25-stat-note">{model.notes.primary} Percentages use the headcount and denominator shown for each group.</p>
      <details className="p25-inline-details">
        <summary>Consolidated statistical register</summary>
        <StatisticalRegister model={model} />
      </details>
      <p className="p25-stat-note">{model.partnershipPolicy.note} <a className="p25-source" href={model.partnershipPolicy.url} target="_blank" rel="noopener noreferrer">{model.partnershipPolicy.label}</a></p>
    </>}
  </section>;
}

function StatisticalRegister({ model }: { model: AudienceModel2025 }) {
  const figures = modelFigures(model);
  const countRows: [string, number][] = [
    ['Total attendance', model.total],
    ...[figures.university, figures.school, figures.students, figures.nonStudents, figures.namedAffiliations]
      .map((row): [string, number] => [row.label, row.count]),
    ...model.industries.map((row): [string, number] => [row.label, row.count]),
    ...[figures.young, figures.adults, figures.aged16To44, figures.aged45To70]
      .map((row): [string, number] => [row.label, row.count]),
    ...model.gender.map((row): [string, number] => [row.label, row.count]),
    ...model.geography.map((row): [string, number] => [row.label, row.count]),
    [figures.international.label, figures.international.count],
    ['Named foreign countries', model.namedForeignCountries],
    ...model.vip.flatMap(group => group.roles.map((row): [string, number] => [row.label, row.count])),
  ];
  const lines = [
    ...countRows.map(([label, count]) => ({ label, value: number.format(count) })),
    { label: 'Student representation', value: formatShare(figures.students.count, model.total) },
    { label: 'Technology share of non-students', value: formatShare(figures.tech.count, figures.nonStudents.count) },
  ];
  return <table className="p25-data-table">
    <caption className="sr-only">Final consolidated statistical register</caption>
    <thead><tr><th scope="col">Metric</th><th scope="col">Final figure</th></tr></thead>
    <tbody>{lines.map(({ label, value }) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
  </table>;
}
