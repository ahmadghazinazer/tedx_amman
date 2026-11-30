import { z } from 'zod';
import { emptyV2Draft, type V2Draft } from '../../src/components/role-studio/V2Types';
import {
  candidateBank,
  teamTasks,
  v2Core,
  v2Teams,
  v2Version,
  type CandidateV2Bank,
} from './role-studio-v2-bank';
import { hash, StudioError, UUID } from './role-studio-service';

const distinct = (items: string[]) => new Set(items).size === items.length;
const text = (max: number) => z.string().trim().min(1).max(max);
const list = (values: string[]) => z.array(z.string().refine((id) => values.includes(id))).refine(distinct);
const invalid = (message = 'Check your answers for this stage.'): never => {
  throw new StudioError(400, message);
};
function parse<T>(schema: z.ZodType<T>, source: unknown): T {
  const result = schema.safeParse(source);
  return result.success ? result.data : invalid();
}
const consent = z
  .object({ accepted: z.literal(true), age: z.enum(['adult', 'minor']), guardian: z.boolean() })
  .refine((v) => v.age === 'adult' || v.guardian);
const profile = z.object({
  hours: z.number().int().min(0).max(100),
  weekdayEvenings: z.boolean(),
  weekends: z.boolean(),
  eventWeek: z.boolean(),
  languages: list(['en', 'ar', 'other']).refine((items) => items.length > 0),
  returning: z.boolean(),
  skills: list([
    'design',
    'video',
    'driving',
    'first_aid',
    'speaking',
    'sales',
    'coding',
    'writing',
    'events',
  ]),
  help: text(500),
});
const elapsedMs = z.number().int().min(0).max(86_400_000).optional();
const judgment = (ids: string[]) =>
  z.object({ most: z.enum(ids), least: z.enum(ids), elapsedMs }).refine((v) => v.most !== v.least);
const camera = z
  .object({
    photo: z.string().regex(UUID).nullable(),
    video: z.string().regex(UUID).nullable(),
    written: z.string().trim().max(4000),
    enabled: z.boolean(),
  })
  .refine((v) => v.enabled || (!v.photo && !v.video))
  .refine(
    (v) => !v.written || (v.written.split(/\s+/u).length >= 80 && v.written.split(/\s+/u).length <= 120),
  );

function requiredMedia(selection: unknown, participantConsent: V2Draft['consent']) {
  const parsed = camera.safeParse(selection);
  if (
    !consent.safeParse(participantConsent).success ||
    !parsed.success ||
    !parsed.data.enabled ||
    !parsed.data.photo ||
    !parsed.data.video ||
    parsed.data.photo === parsed.data.video
  ) {
    throw new StudioError(422, 'Save your roster photo and team video to continue.');
  }
  return parsed.data;
}

export interface V2State {
  bankVersion: string;
  revision: number;
  stage: number;
  draft: V2Draft;
  moduleIds: string[];
  routingExplanation: string[];
  lastRequest: string;
  // Preserve displayed order and stage completion times. Timing does not affect the score.
  orderShown: Record<string, string[]>;
  completedAt: Record<string, string>;
}
export function newV2State(): V2State {
  return {
    bankVersion: v2Version,
    revision: 0,
    stage: 0,
    draft: emptyV2Draft(),
    moduleIds: [],
    routingExplanation: [],
    lastRequest: '',
    orderShown: {},
    completedAt: {},
  };
}
function currentBank(id: string, state: V2State) {
  if (state.bankVersion !== v2Version)
    throw new StudioError(409, 'This invitation needs its original question bank.');
  return candidateBank(id, state.moduleIds);
}
export function openV2(id: string, state: V2State) {
  const bank = currentBank(id, state);
  // A pending draft saved before both media became required might already be at debrief.
  const readyForDebrief = state.draft.camera.enabled && state.draft.camera.photo && state.draft.camera.video;
  const stage = state.stage === 6 && !readyForDebrief ? 5 : state.stage;
  return { version: 2 as const, stage, revision: state.revision, draft: state.draft, bank };
}
function validateCore(input: unknown, bank: CandidateV2Bank): V2Draft['core'] {
  const value = parse(
    z.object({
      radio: z.record(
        z.string(),
        z.object({ action: z.enum(['handle', 'delegate', 'wait']), owner: z.string().trim().max(100) }),
      ),
      judgment: judgment(bank.core.followup.options.map((o) => o.id)),
      handover: text(300),
    }),
    input,
  );
  if (Object.keys(value.radio).length !== bank.core.issues.length) return invalid();
  for (const issue of bank.core.issues) {
    const reply = value.radio[issue.id];
    if (
      !reply ||
      (reply.action === 'delegate' && !bank.core.owners.some((owner) => owner.id === reply.owner))
    )
      return invalid();
    if (reply.action !== 'delegate') reply.owner = '';
  }
  return value;
}
function validateModules(input: unknown, bank: CandidateV2Bank): V2Draft['modules'] {
  const result = parse(
    z.record(
      z.string(),
      z.object({
        judgments: z.record(z.string(), z.object({ most: z.string(), least: z.string(), elapsedMs })),
        work: z.object({ variant: z.string(), choice: z.string(), text: text(1600) }),
      }),
    ),
    input,
  );
  if (bank.modules.length !== 2 || Object.keys(result).length !== bank.modules.length) return invalid();
  for (const module of bank.modules) {
    const answer = result[module.teamId];
    if (!answer || Object.keys(answer.judgments).length !== module.questions.length) return invalid();
    for (const q of module.questions) parse(judgment(q.options.map((o) => o.id)), answer.judgments[q.id]);
    const validChoice = (items: { id: string }[], selected: string) =>
      items.length ? items.some((c) => c.id === selected) : selected === '';
    if (
      !validChoice(module.work.variants, answer.work.variant) ||
      !validChoice(module.work.choices, answer.work.choice)
    )
      return invalid();
  }
  return result;
}

// The shared shift supplies the only evidence available before deep-dives. Observed zero and absent
// dimensions stay distinct so the second module can explore a less sampled area of work.
function baseline(core: V2Draft['core']) {
  const result: Record<string, number> = {};
  const add = (dim: string, points: number) => {
    result[dim] = (result[dim] ?? 0) + points;
  };
  for (const key of v2Core.sort_key) {
    const call = core.radio[key.issue];
    if (call.action === key.disposition && (!key.owners?.length || key.owners.includes(call.owner))) {
      for (const [dim, points] of Object.entries(key.values)) add(dim, points);
    }
  }
  for (const call of Object.values(core.radio)) {
    if (call.action === 'delegate' && call.owner === 'other') {
      for (const [dim, points] of Object.entries(v2Core.missing_owner)) add(dim, points);
    }
  }
  const values = (id: string): Partial<Record<string, number>> =>
    v2Core.followup.options.find((o) => o.id === id)?.values ?? {};
  const most = values(core.judgment.most),
    least = values(core.judgment.least);
  for (const dim of new Set([...Object.keys(most), ...Object.keys(least)])) {
    add(dim, Math.max(-3, Math.min(3, (most[dim] ?? 0) - (least[dim] ?? 0))));
  }
  return result;
}
function routeModules(draft: V2Draft, counts: Record<string, number>) {
  const tasks = teamTasks(),
    teams = v2Teams.filter((t) => t.active);
  const taskTeam = (id: string) => tasks.find((task) => task.id === id)?.team;
  const avoids = new Set(draft.picks.avoid.map(taskTeam));
  const interest = (id: string) =>
    draft.picks.love.filter((task) => taskTeam(task) === id).length -
    draft.picks.avoid.filter((task) => taskTeam(task) === id).length;
  const deficit = (team: (typeof teams)[number]) => Math.max(0, team.min - (counts[team.id] || 0));
  const evidence = baseline(draft.core);
  function exploration(team: (typeof teams)[number]) {
    let weighted = 0,
      observed = 0;
    for (const [dimension, weight] of Object.entries(team.dimension_weights)) {
      if (weight === undefined || !(dimension in evidence)) continue;
      const signal = (3 + Math.max(-3, Math.min(3, evidence[dimension]))) / 6;
      observed += weight;
      weighted += weight * signal;
    }
    return (observed > 0 ? weighted / observed : 0.5) * (1 - observed);
  }
  const tie = (a: (typeof teams)[number], b: (typeof teams)[number]) =>
    deficit(b) - deficit(a) || a.id.localeCompare(b.id);
  const eligible = teams.filter((t) => !avoids.has(t.id));
  const first = teams.slice().sort((a, b) => interest(b.id) - interest(a.id) || tie(a, b))[0];
  const second = eligible
    .filter((t) => t.id !== first?.id)
    .sort((a, b) => exploration(b) - exploration(a) || tie(a, b))[0];
  if (!first || !second) return invalid('At least two available teams are needed for this rehearsal.');
  const tied = teams.filter((t) => interest(t.id) === interest(first.id)).length > 1;
  return {
    moduleIds: [first.id, second.id],
    routingExplanation: [
      `${first.name_en} had the highest net task interest${tied ? ' (tie resolved using remaining minimum capacity, then team ID)' : ''}.${avoids.has(first.id) ? ' The candidate also marked a task in this team to avoid. They can explore its work here and remain excluded from automatic placement in this team.' : ''}`,
      `${second.name_en} had the highest combination of baseline fit and unsampled dimensions among the remaining eligible teams.`,
    ],
  };
}

export function assertV2Upload(state: V2State, input: Record<string, unknown>) {
  if (
    ![5, 6].includes(state.stage) ||
    input.cameraConsent !== true ||
    !consent.safeParse(state.draft.consent).success
  )
    throw new StudioError(409, 'Complete consent and open the camera stage before uploading media.');
  if (input.kind === 'video' && (!state.moduleIds[0] || input.promptTeam !== state.moduleIds[0]))
    throw new StudioError(409, 'Reopen your invitation to record the current team prompt.');
}
export function v2RequestDigest(input: Record<string, unknown>) {
  return hash(JSON.stringify([input.action, input.stage ?? 6, input.revision, input.draft]));
}
export function advanceV2(
  id: string,
  state: V2State,
  input: Record<string, unknown>,
  counts: Record<string, number> = {},
): V2State {
  if (!['save-v2', 'submit-v2'].includes(String(input.action))) return invalid();
  const submit = input.action === 'submit-v2';
  const stage = submit ? 6 : input.stage;
  const digest = v2RequestDigest(input);
  if (digest === state.lastRequest) {
    if (state.stage === 6) requiredMedia(state.draft.camera, state.draft.consent);
    return state;
  }
  if (
    state.stage === 7 ||
    input.revision !== state.revision ||
    typeof stage !== 'number' ||
    !Number.isInteger(stage) ||
    stage < 0 ||
    stage > state.stage ||
    stage > 6
  )
    throw new StudioError(
      409,
      'The rehearsal changed. Reopen your invitation to resume your latest answers.',
    );
  const client = parse(z.record(z.string(), z.unknown()), input.draft);
  const next = structuredClone(state),
    draft = next.draft,
    bank = currentBank(id, state);
  const fresh = emptyV2Draft();
  // Persist only the fields belonging to this stage. Earlier validated answers supplied by the browser cannot replace server state.
  draft.locale = parse(z.enum(['en', 'ar']), client.locale);
  switch (stage) {
    case 0: {
      const value = parse(consent, client.consent);
      if (draft.consent.age !== value.age || draft.consent.guardian !== value.guardian)
        draft.camera = fresh.camera;
      draft.consent = value;
      break;
    }
    case 1:
      draft.profile = parse(profile, client.profile);
      break;
    case 2: {
      const ids = bank.tasks.map((t) => t.id);
      const picks = parse(
        z
          .object({
            love: list(ids).refine((a) => a.length === 5),
            avoid: list(ids).refine((a) => a.length === 2),
          })
          .refine((v) => !v.love.some((task) => v.avoid.includes(task))),
        client.picks,
      );
      draft.picks = picks;
      next.orderShown.tasks = ids;
      break;
    }
    case 3: {
      draft.core = validateCore(client.core, bank);
      const routed = routeModules(draft, counts);
      if (state.moduleIds.join() !== routed.moduleIds.join()) {
        draft.modules = Object.fromEntries(
          Object.entries(draft.modules).filter(([team]) => routed.moduleIds.includes(team)),
        );
        if (state.moduleIds[0] !== routed.moduleIds[0]) draft.camera = fresh.camera;
      }
      Object.assign(next, routed);
      next.orderShown[bank.core.followup.id] = bank.core.followup.options.map((o) => o.id);
      break;
    }
    case 4:
      draft.modules = validateModules(client.modules, bank);
      for (const module of bank.modules)
        for (const question of module.questions)
          next.orderShown[question.id] = question.options.map((o) => o.id);
      break;
    case 5:
      draft.camera = requiredMedia(client.camera, draft.consent);
      break;
    case 6: {
      // Stage 6 never accepts a new media selection. Return to the camera stage to save a retake.
      const saved = requiredMedia(draft.camera, draft.consent);
      const incoming = requiredMedia(client.camera, draft.consent);
      if (saved.photo !== incoming.photo || saved.video !== incoming.video)
        throw new StudioError(422, 'Save the changed photo and video before submitting.');
      const teamIds = bank.teams.map((t) => t.id);
      draft.debrief = parse(
        z.object({
          ranked: list(teamIds).refine((v) => v.length === 3),
          learn: z.enum(teamIds),
          lead: z.boolean(),
        }),
        client.debrief,
      );
      break;
    }
  }
  next.stage = submit ? 7 : Math.min(6, stage + 1);
  next.revision++;
  next.lastRequest = digest;
  next.completedAt[String(stage)] = new Date().toISOString();
  return next;
}

export function v2Review(id: string, state: V2State) {
  const bank = currentBank(id, state),
    draft = state.draft;
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: string) => {
    if (value) rows.push({ label, value });
  };
  const name = (id: string) => bank.teams.find((t) => t.id === id)?.name.en ?? id;
  const picked = (ids: string[]) =>
    ids.map((id) => bank.tasks.find((t) => t.id === id)?.text.en ?? id).join('\n');
  const response = (question: CandidateV2Bank['core']['followup'], answer: V2Draft['core']['judgment']) => {
    const option = (id: string) => question.options.find((o) => o.id === id)?.text.en ?? id;
    add(
      question.prompt.en,
      `Most effective: ${option(answer.most)}\nLeast effective: ${option(answer.least)}`,
    );
  };
  if (state.stage === 7) {
    const p = draft.profile;
    add(
      'Availability',
      [
        `${p.hours} hours per week`,
        ...[
          p.weekdayEvenings && 'Weekday evenings',
          p.weekends && 'Weekends',
          p.eventWeek && 'Event week',
        ].filter(Boolean),
      ].join(' · '),
    );
    add('Organizing experience', p.returning ? 'Returning organizer' : 'New organizer');
    add(
      'Languages',
      p.languages.map((l) => ({ ar: 'Arabic', en: 'English', other: 'Other' })[l] ?? l).join(', '),
    );
    add('Skills', p.skills.map((s) => s.replaceAll('_', ' ')).join(', '));
    add('What friends ask for help with', p.help);
    add('Jobs they want to own', picked(draft.picks.love));
    add('Jobs they would rather avoid', picked(draft.picks.avoid));
    for (const issue of bank.core.issues) {
      const call = draft.core.radio[issue.id];
      const owner = bank.core.owners.find((o) => o.id === call.owner)?.text.en;
      add(
        issue.text.en,
        call.action === 'handle'
          ? 'Handle now'
          : call.action === 'wait'
            ? 'Wait 15 minutes'
            : `Hand over to ${owner}`,
      );
    }
    response(bank.core.followup, draft.core.judgment);
    add('Handover', draft.core.handover);
    add('Why these modules', state.routingExplanation.join('\n'));
    for (const module of bank.modules) {
      const a = draft.modules[module.teamId];
      for (const q of module.questions) response(q, a.judgments[q.id]);
      add(
        `${name(module.teamId)} work sample`,
        [
          module.work.variants.find((o) => o.id === a.work.variant)?.text.en,
          module.work.choices.find((o) => o.id === a.work.choice)?.text.en,
          a.work.text,
        ]
          .filter(Boolean)
          .join('\n'),
      );
    }
    add('Written introduction', draft.camera.written);
    add('First to third team preference', draft.debrief.ranked.map(name).join(' → '));
    add('Team they would like to learn from', name(draft.debrief.learn));
    add('Interested in leading a squad', draft.debrief.lead ? 'Yes' : 'No');
  }
  return {
    responseRows: rows,
    roleOptions: bank.teams.map((team) => ({ id: team.id, label: team.name.en })),
    suggestions: [],
  };
}
