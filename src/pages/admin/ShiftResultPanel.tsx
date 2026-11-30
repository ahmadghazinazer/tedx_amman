import type { ShiftReport } from './role-studio-results';

const teamNames: Record<string, string> = {
  curation: 'Curation', partnerships: 'Partnerships', swat: 'SWAT / Logistics', social: 'Social & Creative', cx: 'CX & PR',
};

export default function ShiftResultPanel({ shift }: { shift: ShiftReport }) {
  const { engagement, teamRoute } = shift;
  return <section className="rs-admin-section" aria-label="Shift results">
    {teamRoute && <>
      <h4>Team work samples</h4>
      {teamRoute.avoided.length > 0 && <p>Teams the organizer wants to avoid: {teamRoute.avoided.map(id => teamNames[id] ?? id).join(', ')}.</p>}
      <div className="rs-team-results">{teamRoute.suggestions.map(team => (
        <article key={team.team}>
          <small>{team.team === teamRoute.primary ? 'First team' : 'Second team'}</small>
          <h5>{team.label.en}</h5>
          {team.workSample && <blockquote dir="auto">{team.workSample}</blockquote>}
          {team.decisionEvidence.length > 0 && <ul>{team.decisionEvidence.map(item =>
            <li key={item.moment}>{item.consequence}</li>)}</ul>}
        </article>
      ))}</div>
    </>}
    <h4>Shift activity</h4>
    <dl className="rs-admin-answers">
      <div><dt>Voice notes played or read</dt><dd>{engagement.notesOpened} of {engagement.notesAvailable}</dd></div>
      <div><dt>Scenario details noticed</dt><dd>{engagement.detailsCaught} of {engagement.detailsObserved}</dd></div>
      {engagement.medianMomentMs !== null && <div><dt>Median time per moment</dt><dd>{Math.round(engagement.medianMomentMs / 1000)} seconds</dd></div>}
    </dl>
    <p>{engagement.followUp}</p>
  </section>;
}
