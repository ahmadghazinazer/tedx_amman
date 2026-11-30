export type StudioStatus = 'invited' | 'expired' | 'revoked' | 'submitted' | 'reviewed';
type ProgressStatus = StudioStatus | 'in-progress';

export const statusLabels: Record<ProgressStatus, string> = {
  invited: 'Awaiting start', 'in-progress': 'In progress', submitted: 'Ready for review',
  reviewed: 'Reviewed', expired: 'Expired', revoked: 'Revoked',
};

export interface StudioInvite {
  id: string;
  name: string;
  version?: number;
  createdAt: string;
  expiresAt: string;
  openedAt?: string | null;
  progress?: number;
  status: StudioStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  decision: string | null;
}

export function progressStatus(invite: StudioInvite): ProgressStatus {
  return invite.status === 'invited' && (invite.openedAt || (invite.progress ?? 0) > 0) ? 'in-progress' : invite.status;
}

interface TeamEvidence {
  team: string;
  label: { en: string; ar: string };
  interestedTasks: number;
  decisionEvidence: { moment: string; consequence: string }[];
  workSample: string | null;
}

export interface ShiftReport {
  variant: string;
  engagement: {
    notesPlayed: number; notesAvailable: number; notesOpened: number; transcriptsRead: number;
    detailsCaught: number; detailsObserved: number; medianMomentMs: number | null;
    attentionFlags: string[]; followUp: string;
  };
  teamRoute?: {
    primary: string; exploration: string; avoided: string[]; suggestions: TeamEvidence[];
  } | null;
  answers: {
    moment: string; title?: string; response?: string; move: string; value?: unknown; elapsedMs: number | null;
    audioPlayed: boolean; transcriptRead: boolean; missed_detail: boolean | null;
    evidence: Record<string, number>; consequence: string;
  }[];
}

export type StudioMediaKind = 'photo' | 'video' | 'handover';

export interface StudioResult {
  invite: StudioInvite;
  version?: number;
  notes: string;
  responseRows: { label: string; value: string }[];
  suggestions: { role: string; label: string; evidence: string[] }[];
  shift?: ShiftReport | null;
}

export interface StudioDetail extends StudioResult {
  roleOptions?: { id: string; label: string }[];
  media: Partial<Record<StudioMediaKind, string | null>>;
}

function csvCell(value: unknown) {
  const text = String(value ?? '');
  const normalized = text.normalize('NFKC').replace(/^[\s\p{Cf}]+/u, '');
  const safe = /^[=+@-]/.test(normalized) || /^[\t\n\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

const resultColumns = [
  'Organizer ID', 'Organizer name', 'Exercise version', 'Status', 'Submitted (ISO)', 'Reviewed (ISO)',
  'Assigned role', 'Primary team sampled', 'Second team sampled', 'Teams to avoid',
  'Team evidence', 'Work samples', 'Voice notes opened', 'Voice notes available', 'Notes played',
  'Transcripts read', 'Details caught', 'Details observed', 'Median time per moment (ms)',
  'Responses', 'Reviewer notes',
];

export function studioResultsCsv(results: StudioResult[]) {
  const records = results.map(({ invite, shift, suggestions, responseRows, notes }) => {
    const route = shift?.teamRoute;
    const engagement = shift?.engagement;
    const sampled = route?.suggestions ?? [];
    const teamName = (id: string | undefined) => sampled.find(team => team.team === id)?.label.en ?? id;
    const evidence = sampled.length
      ? sampled.map(team => [team.label.en, ...team.decisionEvidence.map(item => item.consequence)].join(' · '))
      : suggestions.map(item => [item.label, ...item.evidence].join(' · '));
    return [
      invite.id, invite.name, invite.version, statusLabels[progressStatus(invite)], invite.submittedAt, invite.reviewedAt,
      invite.decision, teamName(route?.primary), teamName(route?.exploration), route?.avoided.join(', '),
      evidence.join('\n'), sampled.filter(team => team.workSample).map(team => team.label.en + ' — ' + team.workSample).join('\n'),
      engagement?.notesOpened, engagement?.notesAvailable, engagement?.notesPlayed, engagement?.transcriptsRead,
      engagement?.detailsCaught, engagement?.detailsObserved, engagement?.medianMomentMs,
      responseRows.map(row => row.label + ' — ' + row.value).join('\n'), notes,
    ];
  });
  return '\uFEFF' + [resultColumns, ...records].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Keep temporary media links and any future credential fields out of portable result files. */
export function studioResultJson({ invite, shift, notes, responseRows, suggestions }: StudioResult) {
  const { id, name, version, submittedAt, reviewedAt, decision, status } = invite;
  return JSON.stringify({
    organizer: { id, name, version, status, submittedAt, reviewedAt, decision },
    responses: responseRows, suggestions, notes,
    ...(shift && { shift: {
      variant: shift.variant, teamRoute: shift.teamRoute, engagement: shift.engagement,
      moments: shift.answers.map(({ moment, title, response, move, value, elapsedMs, audioPlayed, transcriptRead, missed_detail, evidence, consequence }) => ({
        moment, title, response, move, value, elapsedMs, audioPlayed, transcriptRead, missedDetail: missed_detail, evidence, consequence,
      })),
    } }),
  }, null, 2);
}

export function downloadStudioFile(content: string, mime: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
