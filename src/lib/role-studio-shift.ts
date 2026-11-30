// Candidate-only protocol. Scene keys and reviewer evidence are exclusively server-side.
export interface ShiftText {
  en: string;
  ar: string;
}
export interface ShiftOption {
  id: string;
  label: ShiftText;
  hint?: ShiftText;
}
export type ShiftKind =
  | 'welcome'
  | 'profile'
  | 'tasks'
  | 'triage'
  | 'place'
  | 'reply'
  | 'pulse'
  | 'handover'
  | 'work'
  | 'media'
  | 'route'
  | 'board'
  | 'debrief'
  | 'replay'
  | 'card';
export interface ShiftMoment {
  id: string;
  kind: ShiftKind;
  section: 'desk' | 'jobs' | 'core' | 'cx' | 'team' | 'camera' | 'closing';
  title: ShiftText;
  message: ShiftText;
  speaker?: ShiftText;
  transcript?: ShiftText;
  elevenLabsAudio?: { en: string; ar: string };
  photo?: 'banner' | 'guest' | 'theatre';
  options: ShiftOption[];
  owners?: ShiftOption[];
  tasks?: ShiftOption[];
  teams?: ShiftOption[];
  freeReply?: boolean;
  board?: { sources: { name: ShiftText; body: ShiftText }[]; slots: ShiftText[]; cards: ShiftOption[] };
  desks?: Array<ShiftOption & { reason: ShiftText }>;
}
export interface ShiftEvent {
  moment: string;
  time: string;
  text: ShiftText;
}
export interface ShiftView {
  version: 2 | 3;
  experience: 'shift-pilot' | 'team-shift';
  promptTeam?: string;
  teamStops?: ShiftOption[];
  name: string;
  status: 'invited' | 'submitted';
  locale: 'en' | 'ar';
  revision: number;
  expiresAt: string;
  moment: ShiftMoment;
  index: number;
  total: number;
  clock: { minutes: number; remainderMs: number; dispatchMs: number; paused: boolean };
  gate: string;
  queue: number;
  volunteers: { id: string; name: ShiftText; location: string | null }[];
  lastEvent: ShiftEvent | null;
  replay: ShiftEvent[];
  cardMoments: ShiftText[];
}
export interface ShiftAct {
  moment: string;
  revision: number;
  move: string;
  value?: unknown;
  elapsedMs?: number;
  activeClockMs?: number;
  audioPlayed?: boolean;
  transcriptRead?: boolean;
}
