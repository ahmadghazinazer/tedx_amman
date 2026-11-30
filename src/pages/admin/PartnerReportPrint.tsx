import { audienceDemoNotice, type AudienceModel2025, type AudienceModelRow } from '../../content/audienceModel';
import { summarizeCommunity, type CommunitySelection } from '../../content/partnerCommunityFit';
import { PARTNER_SECTORS_2025, type PartnerSectorId } from '../../content/partnerPresentation2025';
import { SocialMediaReach } from './SocialMediaReach';
import { AudienceSourceNote } from './AudienceSourceNote';
import guestsPhoto from '../../assets/moments/2025/distinguished-guests.webp';
import './PartnerReportPrint.css';

const number = new Intl.NumberFormat('en-GB');
const percentage = new Intl.NumberFormat('en-GB', {
  style: 'percent',
  maximumFractionDigits: 2,
});
const difference = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });

function total(rows: readonly AudienceModelRow[]) {
  return rows.reduce((sum, row) => sum + row.count, 0);
}

function share(count: number, denominator: number) {
  return denominator > 0 ? percentage.format(count / denominator) : '—';
}

function AudienceSummary({ model }: { model: AudienceModel2025 }) {
  const universities = total(model.universities);
  const schools = total(model.schools);
  const students = universities + schools;
  const nonStudents = model.total - students;
  const technology = model.industries.find((row) => row.id === 'technology');
  const female = model.gender.find((row) => row.id === 'female');
  const international = total(model.international);
  const leadership = model.vip.find((group) => group.id === 'corporate');

  return <section className="p25-print-model" aria-labelledby="p25-print-model-title">
    <h2 id="p25-print-model-title">2025 audience breakdown</h2>

    <div className="p25-print-model-grid">
      <div className="p25-print-total">
        <strong>{number.format(model.total)}</strong>
        <span>Attendees</span>
      </div>
      <dl className="p25-print-metrics">
        <div>
          <dt>Students</dt>
          <dd><strong>{number.format(students)}</strong><span>{share(students, model.total)} of the audience</span></dd>
        </div>
        <div>
          <dt>International attendees</dt>
          <dd><strong>{number.format(international)}</strong><span>{share(international, model.total)} of the audience</span></dd>
        </div>
        {technology && <div>
          <dt>Technology &amp; telecom affiliates</dt>
          <dd><strong>{number.format(technology.count)}</strong><span>{share(technology.count, nonStudents)} of {number.format(nonStudents)} non-students</span><span>{share(technology.count, model.total)} of the full audience</span></dd>
        </div>}
        {female && <div>
          <dt>Female attendees</dt>
          <dd><strong>{number.format(female.count)}</strong><span>{share(female.count, model.total)} of the audience</span></dd>
        </div>}
      </dl>
    </div>

    <div className="p25-print-details">
      <div>
        <h3>Student composition</h3>
        <p>{number.format(universities)} university students</p>
        <p>{number.format(schools)} Grade 11–12 school students</p>
      </div>
      {leadership && <div className="p25-print-leadership">
        <div>
          <h3>{leadership.label}</h3>
          {leadership.roles.map((role) => <p key={role.id}>{number.format(role.count)} · {role.label}</p>)}
        </div>
        <img src={guestsPhoto} width="1066" height="1600" alt="Guests seated in the front row at the Roman Theatre" />
      </div>}
    </div>

    <h3>Audience data source</h3>
    <AudienceSourceNote reportPeriod={model.reportPeriod} />
  </section>;
}

interface PartnerReportPrintProps {
  model: AudienceModel2025 | null;
  sector: PartnerSectorId;
  partnerName: string;
  targetAudience: string;
  selection: CommunitySelection | null;
  benchmarkPercent?: number;
}

export default function PartnerReportPrint({ model, sector, partnerName, targetAudience, selection, benchmarkPercent }: PartnerReportPrintProps) {
  const focus = PARTNER_SECTORS_2025.find(entry => entry.id === sector) ?? PARTNER_SECTORS_2025[0];
  const community = model && selection ? summarizeCommunity(model, selection) : null;
  const groupLabels = community?.rows.map(row => row.label).join(' · ');

  return <article className="p25-print-summary" aria-labelledby="p25-print-title">
    <header className="p25-print-header">
      <p className="p25-print-label">TEDxAmman · Partnerships</p>
      <h1 id="p25-print-title">Partner audience summary</h1>
      {model?.reportingBasis === 'demonstration' && <p>{audienceDemoNotice}</p>}
      <p className="p25-print-partner">{partnerName.trim() && <><strong>{partnerName.trim()}</strong> · </>}{focus.label}</p>
      {targetAudience.trim() && <p className="p25-print-priority"><strong>Priority audience</strong> · {targetAudience.trim()}</p>}
    </header>

    <section className="p25-print-fit" aria-labelledby="p25-print-fit-title">
      <h2 id="p25-print-fit-title">Selected community in 2025</h2>
      {model && <p className="p25-print-fit-count">
        <strong>{number.format(community?.count ?? 0)}</strong> attendees · {percentage.format(community?.share ?? 0)} of the full 2025 audience
        <span className="p25-print-share-bar" aria-hidden="true"><span style={{ width: `${(community?.share ?? 0) * 100}%` }} /></span>
      </p>}
      {community && benchmarkPercent !== undefined && Number.isFinite(benchmarkPercent) &&
        <p className="p25-print-benchmark">
          Partner-reported share <strong>{percentage.format(benchmarkPercent / 100)}</strong> · TEDxAmman difference <strong>{difference.format(community.share * 100 - benchmarkPercent)} percentage points</strong>
          <span className="p25-print-share-bar" aria-hidden="true"><span style={{ width: `${benchmarkPercent}%` }} /></span>
        </p>}
      <p className="p25-print-groups">{groupLabels || 'No audience groups selected.'}</p>
      <div className="p25-print-proposal">
        <div><h3>Proposed partner activity</h3><p>{focus.activation}</p></div>
        <div><h3>How to measure it</h3><p>{focus.measurement}</p></div>
      </div>
    </section>

    {model && <AudienceSummary model={model} />}
    <SocialMediaReach />
  </article>;
}
