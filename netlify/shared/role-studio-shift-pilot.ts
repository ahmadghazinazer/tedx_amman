import { createHash } from 'node:crypto';
import { z } from 'zod';
import { teamTasks, v2Core, v2Modules, v2Teams, v2Version } from './role-studio-v2-bank';
import { StudioError, UUID } from './role-studio-service';
import type {
  ShiftAct,
  ShiftEvent,
  ShiftMoment,
  ShiftText,
  ShiftView,
} from '../../src/lib/role-studio-shift';
import callTime from '../../content/role-studio/v2/scenes/call-time.json';
import core from '../../content/role-studio/v2/scenes/core.json';
import cx from '../../content/role-studio/v2/scenes/cx.json';
import closing from '../../content/role-studio/v2/scenes/lights-down.json';
import {
  deskScenes,
  deskBoard,
  deskUpdates,
  teamDesks,
  type TeamId,
  type DeskId,
} from './role-studio-team-desks';
import variantsJson from '../../content/role-studio/v2/scenes/pilot-variants.json';

const localized = z.object({ en: z.string().min(1), ar: z.string().min(1) });
const dimensions = z.enum(['OWN', 'CLR', 'PRI', 'CARE', 'DET', 'CALM', 'REL', 'CRE', 'IDEA', 'SYS']);
const effect = z.object({
  outcome: localized,
  evidence: z.partialRecord(dimensions, z.number().int().min(-3).max(3)),
  queue: z.number().int(),
});
const scene = z.object({
  id: z.string(),
  section: z.enum(['desk', 'jobs', 'core', 'cx', 'team', 'camera', 'closing']),
  kind: z.enum([
    'welcome',
    'profile',
    'tasks',
    'route',
    'board',
    'triage',
    'place',
    'reply',
    'pulse',
    'handover',
    'work',
    'media',
    'debrief',
    'replay',
    'card',
  ]),
  title: localized,
  message: localized,
  speaker: localized.optional(),
  transcript: localized.optional(),
  photo: z.enum(['banner', 'guest', 'theatre']).optional(),
  freeReply: z.boolean().optional(),
  callbacks: z
    .array(z.object({ moment: z.string(), moves: z.array(z.string()), outcome: localized }))
    .optional(),
  options: z.array(effect.extend({ id: z.string(), label: localized })),
});
const variant = z.object({
  id: z.string(),
  gate: z.string(),
  start: z.number().int(),
  crew: z.array(localized).length(3),
  guest: localized,
  gateCall: localized,
  clicker: localized,
  banner: localized,
  wait: z.string(),
  detail: z.string(),
  detailChoices: z.array(z.string()).min(1),
  pulse: z.string(),
  journal: localized,
  cxDetail: z.string(),
  guestAction: localized,
  triageKeys: z.record(z.string(), effect),
});
export const pilotScenes = z.array(scene).parse([...callTime, ...core, ...cx, ...closing]);
export const pilotVariants = z.array(variant).min(2).parse(variantsJson);
const checksum = (input: string) => createHash('sha256').update(input).digest('hex');
const pilotVersion = v2Version + ':' + checksum(JSON.stringify([pilotScenes, pilotVariants])).slice(0, 12);
const L = (en: string, ar: string): ShiftText => ({ en, ar });
const activeTeams = v2Teams.filter((t) => t.active);
const teams = activeTeams.map((t) => ({ id: t.id, label: L(t.name_en, t.name_ar), hint: t.mission }));
const owners = v2Core.owners.filter((o) => o.id !== 'other').map((o) => ({ id: o.id, label: o.text }));
const tasks = teamTasks().map((t) => ({ id: t.id, label: t.text }));
const sectionsWithClock = new Set(['core', 'cx', 'team']);
const rotationScene = scene.parse({
  id: 'teams.route',
  section: 'jobs',
  kind: 'route',
  title: L('Choose your two desks', 'اختَر مكتبين لمناوبتك'),
  message: L(
    'Start with the team you want to try most. Pick a second desk to see how a different role feels.',
    'بلّش بالفريق اللي حابب تجرّبه أكتر شي. اختَر مكتب ثاني حتى تجرّب دور مختلف.',
  ),
  options: [],
});
const teamScenes = Object.fromEntries([
  ...Object.keys(teamDesks).map((id) => [id, z.array(scene).parse(deskScenes(id as DeskId))]),
  ['cx', pilotScenes.filter((s) => ['cx.scan', 'cx.journalist', 'cx.work'].includes(s.id))],
]) as Record<TeamId, typeof pilotScenes>;
const teamVersion =
  pilotVersion +
  '.teams.' +
  checksum(JSON.stringify([rotationScene, teamScenes, teamDesks, deskUpdates])).slice(0, 12);
const commonScenes = pilotScenes.filter((s) => ['desk', 'jobs', 'core'].includes(s.section));
const endScenes = pilotScenes.filter((s) => ['camera', 'closing'].includes(s.section));
const teamIds = teams.map((t) => t.id);
export interface TeamRoute {
  primary: TeamId;
  exploration: TeamId;
  avoided: TeamId[];
}
function routeScenes(state: PilotState) {
  if (state.experience !== 'teams') return pilotScenes;
  const route = state.teamRoute;
  return [
    ...commonScenes,
    rotationScene,
    ...(route ? [...teamScenes[route.primary], ...teamScenes[route.exploration]] : []),
    ...endScenes,
  ];
}
function currentScene(state: PilotState) {
  return routeScenes(state)[state.index];
}
function boardFor(sceneId: string, state: PilotState) {
  return deskBoard(sceneId.split('.')[0] as DeskId, state.variant);
}

const timed = (s: (typeof pilotScenes)[number]) =>
  sectionsWithClock.has(s.section) && !['handover', 'work'].includes(s.kind);
function requireInput(valid: unknown, message = 'Check the selection for this moment.'): asserts valid {
  if (!valid) throw new StudioError(400, message);
}
function checkList(input: unknown, ids: string[], min: number, max: number) {
  const a = z.array(z.enum(ids)).min(min).max(max).parse(input);
  requireInput(new Set(a).size === a.length);
  return a;
}
function checkText(v: unknown, max = 600) {
  return z.string().trim().min(1).max(max).parse(v);
}
function shuffled<T extends { id: string }>(items: T[], key: string) {
  return [...items].sort((a, b) => checksum(key + '|' + a.id).localeCompare(checksum(key + '|' + b.id)));
}
export type PilotMedia = { kind: 'video' | 'photo' | 'handover'; team?: string; src: string };
interface RecordOfMove {
  id: string;
  move: string;
  value?: unknown;
  elapsedMs: number | null;
  activeClockMs: number;
  audioPlayed: boolean;
  transcriptRead: boolean;
  noteAvailable: boolean;
  detailCaught: boolean | null;
  event: ShiftEvent;
  evidence: Partial<Record<z.infer<typeof dimensions>, number>>;
}
export interface PilotState {
  experience?: 'teams';
  teamRoute?: TeamRoute;
  seed: string;
  name: string;
  expiresAt: string;
  bankVersion: string;
  variant: number;
  index: number;
  revision: number;
  locale: 'en' | 'ar';
  clockMs: number;
  queue: number;
  volunteers: ShiftView['volunteers'];
  log: RecordOfMove[];
  lastRequest: string;
  media: { photo: string; video: string } | null;
}
export function newPilot(seed: string, name: string, index: number, expiresAt: string): PilotState {
  const v = pilotVariants[index % pilotVariants.length];
  return {
    seed,
    name,
    expiresAt,
    bankVersion: pilotVersion,
    variant: index % pilotVariants.length,
    index: 0,
    revision: 0,
    locale: 'en',
    clockMs: 0,
    queue: 16,
    volunteers: v.crew.map((name, i) => ({ id: 'crew-' + (i + 1), name, location: null })),
    log: [],
    lastRequest: '',
    media: null,
  };
}
export function newTeamShift(seed: string, name: string, index: number, expiresAt: string): PilotState {
  return { ...newPilot(seed, name, index, expiresAt), bankVersion: teamVersion, experience: 'teams' };
}
const evidenceSkills: Record<string, ShiftText> = {
  OWN: L('following up on a handover', 'متابعة تسليم المسؤوليات'),
  CLR: L('giving clear directions', 'إعطاء تعليمات واضحة'),
  PRI: L('deciding what needs attention first', 'تحديد الأولويات'),
  CARE: L('responding to a guest’s needs', 'مساعدة الضيوف حسب احتياجاتهم'),
  DET: L('checking details', 'تدقيق التفاصيل'),
  CALM: L('working through an interruption', 'التعامل مع المقاطعات'),
  REL: L('coordinating with people', 'التنسيق مع الناس'),
  CRE: L('developing creative options', 'تطوير أفكار إبداعية'),
  IDEA: L('working with ideas', 'تطوير الأفكار'),
  SYS: L('organizing a process', 'تنظيم خطوات العمل'),
};
function deskSuggestions(state: PilotState) {
  const picks = state.log.find((entry) => entry.id === 'jobs.claim')?.value as
    { love: string[]; avoid: string[] } | undefined;
  const evidence = Object.fromEntries(
    dimensions.options.map((key) => [
      key,
      state.log
        .filter((entry) => entry.id.startsWith('core.'))
        .reduce((total, entry) => total + (entry.evidence[key] ?? 0), 0),
    ]),
  );
  const ranked = activeTeams
    .map((team) => {
      const jobs = teamTasks().filter((job) => job.team === team.id);
      const pins = jobs.filter((job) => picks?.love.includes(job.id));
      const passed = jobs.filter((job) => picks?.avoid.includes(job.id)).length;
      const signals = Object.entries(team.dimension_weights)
        .map(([key, weight]) => ({ key, strength: weight * (evidence[key] ?? 0) }))
        .sort((a, b) => b.strength - a.strength);
      const signal = signals.reduce((total, item) => total + item.strength, 0);
      const skill = signals[0].strength > 0 ? evidenceSkills[signals[0].key] : null;
      return { team: team.id, pins, passed, signal, skill };
    })
    .sort(
      (a, b) =>
        b.pins.length - b.passed - (a.pins.length - a.passed) ||
        b.signal - a.signal ||
        a.team.localeCompare(b.team),
    );
  const [interest, ...remaining] = ranked;
  const [exploration] = [...remaining].sort(
    (a, b) =>
      a.passed - b.passed ||
      b.signal - a.signal ||
      a.pins.length - b.pins.length ||
      a.team.localeCompare(b.team),
  );
  return [interest, exploration, ...remaining.filter((desk) => desk !== exploration)];
}
function fill(state: PilotState, l: ShiftText, extras: Record<string, ShiftText> = {}): ShiftText {
  const v = pilotVariants[state.variant],
    s = currentScene(state);
  const volunteer = state.volunteers.find((p) => !p.location) ?? state.volunteers.at(-1)!;
  const fields: Record<string, ShiftText> = {
    ...extras,
    gate: L(v.gate, v.gate),
    guest: v.guest,
    gateCall: v.gateCall,
    clicker: v.clicker,
    banner: v.banner,
    guestAction: v.guestAction,
    journal: v.journal,
    volunteer: extras.volunteer ?? volunteer.name,
  };
  const places: Record<string, ShiftText> = {
    'core.gate': L('Gate {gate}', 'بوابة {gate}'),
    'core.clicker': L('the stage', 'المسرح'),
    'core.banner': L('the partner village', 'قرية الشركاء'),
    'core.guest': L('the guest entrance', 'مدخل الضيوف'),
  };
  fields.place = places[s.id] ?? s.title;
  const translated = (lang: 'en' | 'ar') => {
    let text = l[lang];
    for (let depth = 0; depth < 4 && text.includes('{'); depth++) {
      text = text.replace(/\{(\w+)\}/g, (_, key: string) => {
        if (!fields[key]) throw new Error('Missing shift text field ' + key + ' in ' + s.id);
        return fields[key][lang];
      });
    }
    return text;
  };
  return L(translated('en'), translated('ar'));
}
function roundMinute(state: PilotState) {
  return Math.min(990, pilotVariants[state.variant].start + Math.floor(state.clockMs / 9000));
}
function clockLabel(n: number) {
  return `${Math.floor(n / 60) % 12 || 12}:${String(n % 60).padStart(2, '0')}`;
}
function participantMoment(state: PilotState): ShiftMoment {
  const s = currentScene(state);
  const board = s.kind === 'board' ? boardFor(s.id, state) : null;
  return {
    id: s.id,
    kind: s.kind,
    section: s.section,
    title: fill(state, s.title),
    message: board
      ? board.brief
      : state.teamRoute && s.id === 'camera.pass'
        ? v2Modules[state.teamRoute.primary].camera
        : state.teamRoute && s.kind === 'debrief'
          ? L(
              'Rank your available teams in order of preference. Which one would you like to learn from?',
              'رتّب الفرق المتاحة حسب تفضيلك. ومن أي فريق بتحب تتعلّم؟',
            )
          : fill(state, s.message),
    ...(board && {
      board: {
        sources: board.sources,
        slots: board.slots.map((slot) => slot.label),
        cards: shuffled(board.cards, state.seed + s.id),
      },
    }),
    ...(s.kind === 'route' && {
      desks: deskSuggestions(state).map(({ team, pins, skill }, index) => ({
        ...teams.find((t) => t.id === team)!,
        reason:
          index === 1 && skill
            ? L(
                'Your radio choices involved ' + skill.en + '. Try that at this desk.',
                'اختياراتك باللاسلكي كان فيها ' + skill.ar + '. جرّبها بهالمكتب.',
              )
            : pins.length
              ? L('You pinned “' + pins[0].text.en + '”.', 'اخترت مهمة «' + pins[0].text.ar + '».')
              : L('Try a different part of the shift.', 'جرّب جانب مختلف من المناوبة.'),
      })),
    }),
    ...(s.speaker && { speaker: fill(state, s.speaker) }),
    ...(s.transcript && { transcript: fill(state, s.transcript) }),
    ...(s.photo && { photo: s.photo }),
    ...(s.freeReply && { freeReply: true }),
    options: shuffled(
      s.options.map((o) => ({ id: o.id, label: fill(state, o.label) })),
      state.seed + s.id,
    ),
    ...(s.kind === 'triage' && { owners }),
    ...(s.kind === 'tasks' && { tasks: shuffled(tasks, state.seed + 'tasks') }),
    ...(s.kind === 'debrief' && {
      teams: teams.filter((t) => !state.teamRoute?.avoided.includes(t.id as TeamId)),
    }),
  };
}
export function pilotView(state: PilotState, resumed = true): ShiftView {
  const sequence = routeScenes(state);
  const moment = participantMoment(state),
    done = moment.kind === 'card',
    replay =
      done || moment.kind === 'replay'
        ? state.log
            .filter((x) => sectionsWithClock.has(sequence.find((s) => s.id === x.id)!.section))
            .map((x) => x.event)
        : [];
  const highlights = [
    replay.find((x) => x.moment.startsWith('core.place.')),
    state.teamRoute
      ? replay.find((x) => x.moment.startsWith(state.teamRoute!.primary + '.'))
      : replay.find((x) => x.moment === 'cx.journalist'),
    state.teamRoute
      ? replay.find((x) => x.moment.startsWith(state.teamRoute!.exploration + '.'))
      : replay.find((x) => x.moment === 'cx.work'),
  ].filter((x): x is ShiftEvent => !!x);
  return {
    version: state.experience === 'teams' ? 3 : 2,
    experience: state.experience === 'teams' ? 'team-shift' : 'shift-pilot',
    promptTeam: state.teamRoute?.primary ?? 'cx',
    ...(state.teamRoute && {
      teamStops: [state.teamRoute.primary, state.teamRoute.exploration].map((id) =>
        teams.find((t) => t.id === id)!,
      ),
    }),
    name: state.name,
    status: done ? 'submitted' : 'invited',
    locale: state.locale,
    revision: state.revision,
    expiresAt: state.expiresAt,
    moment,
    index: state.index,
    total: sequence.length + (state.experience === 'teams' && !state.teamRoute ? 6 : 0),
    clock: {
      minutes: roundMinute(state),
      remainderMs: state.clockMs % 9000,
      dispatchMs: state.log
        .filter((l) => ['core.gate', 'core.clicker', 'core.banner', 'core.guest'].includes(l.id))
        .reduce((n, l) => n + l.activeClockMs, 0),
      paused: resumed || !timed(currentScene(state)),
    },
    gate: pilotVariants[state.variant].gate,
    queue: state.queue,
    volunteers: structuredClone(state.volunteers),
    lastEvent: state.log.at(-1)?.event ?? null,
    replay,
    cardMoments: done ? highlights.map((e) => e.text) : [],
  };
}
export function actPilot(state: PilotState, body: ShiftAct, media: Map<string, PilotMedia> = new Map()) {
  const digest = checksum(JSON.stringify([body.revision, body.moment, body.move, body.value ?? null]));
  if (state.lastRequest === digest) return state;
  if (
    state.bankVersion !== (state.experience === 'teams' ? teamVersion : pilotVersion) ||
    body.revision !== state.revision ||
    body.moment !== currentScene(state).id ||
    currentScene(state).kind === 'card'
  )
    throw new StudioError(409, 'Reopen the shift to see its latest moment.');
  const s = currentScene(state),
    v = pilotVariants[state.variant],
    move = body.move;
  const opt = s.options.find((o) => o.id === move);
  const next = structuredClone(state);
  let outcome = opt?.outcome ?? L('The organizer desk saved your reply.', 'مكتب المنظّمين حفظ ردّك.');
  let evidence = opt?.evidence ?? {},
    delta = opt?.queue ?? 0,
    detailCaught: boolean | null = null,
    value = body.value;
  const extras: Record<string, ShiftText> = {};
  try {
    switch (s.id) {
      case 'desk.consent': {
        requireInput(move === 'agree');
        const c = z.object({ locale: z.enum(['en', 'ar']), accepted: z.literal(true) }).parse(value);
        next.locale = c.locale;
        value = c;
        break;
      }
      case 'desk.hours':
        requireInput(move === 'send');
        value = z
          .object({
            hours: z.number().int().min(0).max(100),
            weekdayEvenings: z.boolean(),
            weekends: z.boolean(),
            eventWeek: z.boolean(),
          })
          .parse(value);
        break;
      case 'desk.languages':
        requireInput(move === 'send');
        value = checkList(value, ['en', 'ar', 'other'], 1, 3);
        break;
      case 'desk.returning':
        requireInput(['new', 'returning'].includes(move));
        value = null;
        break;
      case 'desk.skills':
        requireInput(move === 'send');
        value = checkList(
          value,
          ['design', 'video', 'driving', 'first_aid', 'speaking', 'sales', 'coding', 'writing', 'events'],
          0,
          9,
        );
        break;
      case 'desk.help':
        requireInput(move === 'send');
        value = checkText(value, 500);
        break;
      case 'jobs.claim': {
        requireInput(move === 'claim');
        const d = z.object({ love: z.array(z.string()), avoid: z.array(z.string()) }).parse(value);
        const ids = tasks.map((t) => t.id);
        const love = checkList(d.love, ids, 5, 5),
          avoid = checkList(d.avoid, ids, 2, 2);
        requireInput(!love.some((id) => avoid.includes(id)));
        value = { love, avoid };
        outcome = L(
          'Your shift board holds five jobs. The first call is coming in.',
          'لوحتك عليها خمس مهام، وأول نداء بالطريق.',
        );
        break;
      }
      case 'teams.route': {
        requireInput(move === 'choose');
        const selection = z
          .object({
            primary: z.enum(teamIds),
            exploration: z.enum(teamIds),
            avoided: z.array(z.enum(teamIds)),
          })
          .parse(value);
        const { primary, exploration } = selection;
        requireInput(primary !== exploration);
        const avoided = checkList(selection.avoided, teamIds, 0, teamIds.length - 2);
        requireInput(!avoided.includes(primary) && !avoided.includes(exploration));
        next.teamRoute = {
          primary: primary as TeamId,
          exploration: exploration as TeamId,
          avoided: avoided as TeamId[],
        };
        value = next.teamRoute;
        const first = teams.find((t) => t.id === primary)!.label;
        outcome = L('Your first desk is ' + first.en + '.', 'مكتبك الأول هو ' + first.ar + '.');
        break;
      }
      case 'camera.pass': {
        requireInput(move === 'save');
        const pick = z
          .object({
            photo: z.string().regex(UUID),
            video: z.string().regex(UUID),
            cameraConsent: z.literal(true),
          })
          .parse(value);
        if (
          media.get(pick.photo)?.kind !== 'photo' ||
          media.get(pick.video)?.kind !== 'video' ||
          media.get(pick.video)?.team !== (state.teamRoute?.primary ?? 'cx')
        )
          throw new StudioError(422, 'Save your photo and team video first.');
        next.media = { photo: pick.photo, video: pick.video };
        value = next.media;
        outcome = state.teamRoute
          ? L('Your badge photo and team video are saved.', 'صورة بطاقتك وفيديو إجابتك للفريق انحفظوا.')
          : L('Your private pass and welcome video are saved.', 'صورتك وفيديو الترحيب انحفظوا بملفّك الخاص.');
        break;
      }
      case 'lights.debrief': {
        requireInput(move === 'rank');
        const d = z
          .object({ ranked: z.array(z.string()), learn: z.string(), lead: z.boolean() })
          .parse(value);
        const ids = teamIds.filter((id) => !state.teamRoute?.avoided.includes(id as TeamId));
        const count = Math.min(3, ids.length);
        value = { ...d, ranked: checkList(d.ranked, ids, count, count), learn: z.enum(ids).parse(d.learn) };
        outcome = L('The desk has your team preferences.', 'مكتب المنظّمين استلم تفضيلاتك للفرق.');
        break;
      }
      case 'lights.replay':
        requireInput(move === 'finish');
        requireInput(
          next.media &&
            media.get(next.media.photo)?.kind === 'photo' &&
            media.get(next.media.video)?.kind === 'video',
        );
        outcome = L('Your shift is complete.', 'اكتملت مناوبتك.');
        break;
      default:
        if (s.kind === 'board') {
          requireInput(move === 'assign');
          const board = boardFor(s.id, state);
          const answers = checkList(
            value,
            board.cards.map((c) => c.id),
            board.slots.length,
            board.slots.length,
          );
          const results = board.slots.map((slot, i) => {
            const hit = slot.accepts.includes(answers[i]);
            if (hit) evidence[slot.dimension] = 1;
            return hit ? slot.hit : slot.miss;
          });
          outcome = L(results.map((r) => r.en).join(' '), results.map((r) => r.ar).join(' '));
          detailCaught = board.slots.every((slot, i) => slot.accepts.includes(answers[i]));
          value = answers;
        } else if (s.kind === 'triage') {
          requireInput(opt);
          if (move === 'handoff') {
            const owner = owners.find((o) => o.id === value);
            requireInput(owner);
            extras.owner = owner.label;
          } else value = null;
          const item = s.id.split('.')[1],
            key = move === 'handoff' ? `${move}.${value}` : move;
          const override = v.triageKeys[`${item}.${key}`] ?? v.triageKeys[`${item}.${move}`];
          if (override) {
            outcome = override.outcome;
            evidence = override.evidence;
            delta = override.queue;
          }
          if (item === v.detail) detailCaught = v.detailChoices.includes(key);
        } else if (s.kind === 'place') {
          requireInput(opt);
          const volunteer = next.volunteers.find((p) => !p.location && (value == null || p.id === value));
          requireInput(volunteer);
          extras.volunteer = volunteer.name;
          if (next.volunteers.some((p) => p.location === move)) {
            delta = Math.trunc(delta / 2);
            evidence = {};
            outcome = L(
              '{volunteer} joins the teammate already at this post.',
              '{volunteer} انضمّ للزميل الموجود في الموقع.',
            );
          }
          volunteer.location = move;
          value = volunteer.id;
        } else if (s.kind === 'reply' || s.kind === 'pulse') {
          if (s.freeReply && move === 'text') {
            value = checkText(value);
            outcome = L(
              'Your teammate received your message and will check back with you.',
              'زميلك استلم رسالتك ورح يرجعلك بالتحديث.',
            );
            evidence = {};
          } else {
            requireInput(opt);
            value = null;
          }
          if (s.kind === 'pulse') detailCaught = move === v.pulse;
          if (s.id === 'cx.journalist' && move !== 'text') detailCaught = move === v.cxDetail;
        } else if (s.kind === 'handover') {
          if (move === 'voice') {
            requireInput(typeof value === 'string' && media.get(value)?.kind === 'handover');
          } else {
            requireInput(move === 'text');
            value = checkText(value, 600);
          }
          outcome = L(
            'The next organizer received your handover at Gate {gate}.',
            'المنظّم اللي بعدك استلم رسالتك عند بوابة {gate}.',
          );
        } else if (s.kind === 'work') {
          requireInput(opt);
          value = checkText(value, 1200);
        } else requireInput(false);
    }
    const elapsed =
      body.elapsedMs === undefined ? null : z.number().int().min(0).max(86400000).parse(body.elapsedMs);
    const audioPlayed = z.boolean().optional().parse(body.audioPlayed) ?? false,
      transcriptRead = z.boolean().optional().parse(body.transcriptRead) ?? false;
    const reportedActive = z.number().int().min(0).max(86400000).optional().parse(body.activeClockMs);
    const active = timed(s)
      ? Math.min(reportedActive ?? (move === 'text' ? 0 : (elapsed ?? 0)), elapsed ?? reportedActive ?? 0)
      : 0;
    next.clockMs += active;
    delta += Math.min(8, Math.floor(active / 10500));
    next.queue = Math.max(0, Math.min(60, next.queue + delta));
    const callback = s.callbacks?.find((c) =>
      state.log.some((previous) => previous.id === c.moment && c.moves.includes(previous.move)),
    );
    if (callback) outcome = L(outcome.en + ' ' + callback.outcome.en, outcome.ar + ' ' + callback.outcome.ar);
    const event: ShiftEvent = {
      moment: s.id,
      time: clockLabel(roundMinute(next)),
      text: fill(state, outcome, extras),
    };
    next.log.push({
      id: s.id,
      move,
      value,
      elapsedMs: elapsed,
      activeClockMs: active,
      noteAvailable: !!s.transcript,
      audioPlayed: !!s.transcript && audioPlayed,
      transcriptRead: !!s.transcript && transcriptRead,
      detailCaught,
      event,
      evidence,
    });
    next.index++;
    next.revision++;
    next.lastRequest = digest;
    return next;
  } catch (error) {
    if (error instanceof z.ZodError) throw new StudioError(400, 'Check the reply for this moment.');
    throw error;
  }
}
function median(numbers: number[]) {
  const a = [...numbers].sort((x, y) => x - y);
  const n = a.length;
  return n ? Math.round((a[Math.floor((n - 1) / 2)] + a[Math.floor(n / 2)]) / 2) : null;
}
function describeMove(state: PilotState, entry: RecordOfMove, s: (typeof pilotScenes)[number]) {
  const value = entry.value;
  const labels = (ids: string[], choices: { id: string; label: ShiftText }[]) =>
    ids.map((id) => choices.find((c) => c.id === id)?.label.en ?? id).join(', ');
  const pick = s.options.find((o) => o.id === entry.move);
  if (entry.id === 'camera.pass') return 'Private badge photo and video saved';
  if (entry.move === 'voice') return 'Recorded handover';
  if (s.kind === 'board' && Array.isArray(value)) {
    const board = boardFor(s.id, state);
    return board.slots.map((slot, i) => slot.label.en + ': ' + labels([value[i]], board.cards)).join(' · ');
  }
  if (s.kind === 'route' && state.teamRoute) {
    const { primary, exploration, avoided } = state.teamRoute;
    return (
      labels([primary, exploration], teams) + (avoided.length ? ' · Avoid: ' + labels(avoided, teams) : '')
    );
  }
  if (s.kind === 'tasks' && value) {
    const pins = value as { love: string[]; avoid: string[] };
    return 'Claimed: ' + labels(pins.love, tasks) + ' · Passed: ' + labels(pins.avoid, tasks);
  }
  if (s.kind === 'debrief' && value) {
    const d = value as { ranked: string[]; learn: string; lead: boolean };
    return (
      'Ranked: ' +
      labels(d.ranked, teams) +
      ' · Learn: ' +
      labels([d.learn], teams) +
      ' · Lead: ' +
      (d.lead ? 'yes' : 'no')
    );
  }
  if (s.id === 'desk.hours' && value) {
    const a = value as { hours: number; weekdayEvenings: boolean; weekends: boolean; eventWeek: boolean };
    return [
      a.hours + ' hours/week',
      a.weekdayEvenings && 'Weekday evenings',
      a.weekends && 'Weekends',
      a.eventWeek && 'Event week',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (s.id === 'desk.consent') return 'Accepted · ' + (state.locale === 'ar' ? 'Arabic' : 'English');
  if (s.kind === 'place' && typeof value === 'string') {
    const crew = state.volunteers.find((v) => v.id === value);
    return (crew?.name.en ?? value) + ' → ' + (pick ? fill(state, pick.label).en : entry.move);
  }
  if (entry.move === 'handoff' && typeof value === 'string')
    return 'Handed off to ' + labels([value], owners);
  if (Array.isArray(value)) return labels(value, s.options) || 'None selected';
  if (typeof value === 'string') return s.kind === 'work' && pick ? pick.label.en + ' · ' + value : value;
  return pick?.label.en ?? entry.event.text.en;
}
export function pilotReview(states: PilotState[]) {
  const normalized = (s: string) =>
    s
      .toLocaleLowerCase()
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const words = (s: string) => new Set(normalized(s).split(' ').filter(Boolean));
  return states.map((state) => {
    const entries = state.log;
    const sequence = routeScenes(state);
    const actions = new Map(
      entries.map((row, index) => {
        const s = sequence[index];
        return [
          row.id,
          {
            title: fill({ ...state, index }, s.title).en,
            response: describeMove({ ...state, index }, row, s),
          },
        ];
      }),
    );
    const notes = entries.filter((x) => x.noteAvailable),
      details = entries.filter((x) => x.detailCaught !== null);
    const misses = details.filter((r) => r.detailCaught === false),
      unopened = entries.filter(
        (r) =>
          r.noteAvailable &&
          !r.audioPlayed &&
          !r.transcriptRead &&
          r.elapsedMs !== null &&
          r.elapsedMs < 2000,
      );
    const similar = entries
      .filter(
        (r) =>
          (r.id === 'core.handover' || r.id.endsWith('.work')) &&
          typeof r.value === 'string' &&
          words(r.value).size >= 6 &&
          states.some(
            (other) =>
              other !== state &&
              other.log.some((o) => {
                if (o.id !== r.id || typeof o.value !== 'string') return false;
                const a = words(r.value as string),
                  b = words(o.value);
                return [...a].filter((w) => b.has(w)).length / new Set([...a, ...b]).size >= 0.85;
              }),
          ),
      )
      .map((r) => r.id);
    return {
      name: state.name,
      variant: pilotVariants[state.variant].id,
      status: currentScene(state).kind === 'card' ? 'submitted' : 'in progress',
      teamRoute: state.teamRoute
        ? {
            ...state.teamRoute,
            suggestions: [state.teamRoute.primary, state.teamRoute.exploration].map((team) => ({
              team,
              label: teams.find((t) => t.id === team)!.label,
              interestedTasks: deskSuggestions(state).find((t) => t.team === team)!.pins.length,
              decisionEvidence: entries
                .filter((r) => r.id.startsWith(team + '.') && Object.values(r.evidence).some((v) => v > 0))
                .map((r) => ({
                  moment: r.id,
                  consequence: actions.get(r.id)!.response + ' — ' + r.event.text.en,
                })),
              workSample: (entries.find((r) => r.id === team + '.work')?.value as string | undefined) ?? null,
            })),
          }
        : null,
      engagement: {
        notesPlayed: notes.filter((x) => x.audioPlayed).length,
        notesAvailable: notes.length,
        notesOpened: notes.filter((x) => x.audioPlayed || x.transcriptRead).length,
        transcriptsRead: notes.filter((x) => x.transcriptRead).length,
        detailsCaught: details.length - misses.length,
        detailsObserved: details.length,
        medianMomentMs: median(entries.flatMap((r) => (r.elapsedMs === null ? [] : [r.elapsedMs]))),
        pulse: entries.find((x) => x.id === 'core.pulse')?.detailCaught ?? null,
        attentionFlags: unopened.map((r) => r.id),
        similarWork: similar,
        followUp:
          misses.length >= 2
            ? 'Discuss the missed updates in an interview or offer a rerun.'
            : 'Review the work sample and choices.',
      },
      answers: entries.map((r) => ({
        moment: r.id,
        ...actions.get(r.id)!,
        move: r.move,
        value: ['camera.pass'].includes(r.id) || r.move === 'voice' ? undefined : r.value,
        elapsedMs: r.elapsedMs,
        audioPlayed: r.audioPlayed,
        transcriptRead: r.transcriptRead,
        missed_detail: r.detailCaught === null ? null : !r.detailCaught,
        evidence: r.evidence,
        consequence: r.event.text.en,
      })),
    };
  });
}
