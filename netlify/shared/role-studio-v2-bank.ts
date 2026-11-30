import { createHash } from 'node:crypto';
import { z } from 'zod';
import teamsJson from '../../content/role-studio/v2/teams.json';
import tasksJson from '../../content/role-studio/v2/tasks.json';
import coreJson from '../../content/role-studio/v2/core.json';
import modulesJson from '../../content/role-studio/v2/modules.json';

// This file and the raw content it reads belong in server bundles only.
const dimensions = z.enum(['OWN', 'CLR', 'PRI', 'CARE', 'DET', 'CALM', 'REL', 'CRE', 'IDEA', 'SYS']);
const id = z.string().min(1);
const localized = z.object({ en: z.string().trim().min(1), ar: z.string().trim().min(1) });
const choice = z.object({ id, text: localized });
const values = z.partialRecord(dimensions, z.number().int().min(-3).max(4));
const approval = z.enum(['draft', 'requires-medical-review', 'requires-pr-review']);
const question = z.object({
  id, prompt: localized, approval,
  options: z.array(choice.extend({ values })).length(4),
});
const criterion = z.object({ id, text: localized, values });
const profileSkill = z.enum(['design','video','driving','first_aid','speaking','sales','coding','writing','events']);
const availabilityPeriod = z.enum(['weekdayEvenings','weekends','eventWeek']);
const team = z.object({
  id, name_en: id, name_ar: id, mission: localized, active: z.boolean(),
  subroles: z.array(z.object({ id, name: localized })).min(1),
  dimension_weights: z.partialRecord(dimensions, z.number().positive().max(1)),
  min: z.number().int().nonnegative(), max: z.number().int().nonnegative(),
  skill_tags: z.array(profileSkill).min(1), load: z.object({ hours: z.number().nonnegative(), periods: z.array(availabilityPeriod) }),
  starter_tasks: z.array(z.object({ subrole: id, text: localized })).min(1),
});
const task = choice.extend({ team: id, subrole: id, fallbackFor: id.optional() });
const moduleSchema = z.object({
  teamId: id, questions: z.array(question).length(2),
  work: z.object({
    id, prompt: localized, variants: z.array(choice.extend({ criteria: z.array(criterion).min(1) })),
    choices: z.array(choice.extend({ values })), criteria: z.array(criterion),
    conditional_criteria: z.array(z.object({ choiceId:id, criterion })).optional(),
  }), camera: localized,
});
const coreSchema = z.object({
  setting: localized, issues: z.array(choice).length(4), owners: z.array(choice).min(1),
  sort_key: z.array(z.object({ issue: id, disposition: id, owners: z.array(id).optional(), values })),
  missing_owner: values, followupContext: z.record(z.string(), localized), followup: question, handover: localized, handover_criteria: z.array(criterion),
  camera_criteria: z.array(z.object({ id, text: localized, maximum: z.literal(2) })).length(4),
});
export const v2Teams = z.array(team).min(2).parse(teamsJson);
export const v2Tasks = z.array(task).parse(tasksJson);
export const v2Core = coreSchema.parse(coreJson);
const moduleList = z.array(moduleSchema).parse(modulesJson);
export const v2Modules = Object.fromEntries(moduleList.map(module => [module.teamId, module]));
export type V2Localized = z.infer<typeof localized>;
export type V2Dimension = z.infer<typeof dimensions>;

function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate ' + label);
}

function validateBank() {
  unique(v2Teams.map(t => t.id), 'team ID');
  unique(v2Tasks.map(t => t.id), 'task ID');
  unique(moduleList.map(m => m.teamId), 'module team');
  const questions = [v2Core.followup, ...moduleList.flatMap(m => m.questions)];
  unique([...questions.map(q => q.id), ...moduleList.map(m => m.work.id)], 'question ID');
  unique(v2Core.issues.map(i => i.id), 'core issue');
  unique(v2Core.owners.map(i => i.id), 'core owner');
  for (const q of questions) unique(q.options.map(o => o.id), q.id + ' option');
  for (const t of v2Teams) {
    const sum = Object.values(t.dimension_weights).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 1) > 0.00001 || t.min > t.max || !v2Modules[t.id]) throw new Error('Invalid team ' + t.id);
    unique(t.subroles.map(s => s.id), t.id + ' sub-role');
    for (const subrole of t.subroles) {
      if (!t.starter_tasks.some(s => s.subrole === subrole.id)) throw new Error('Missing starter task for ' + subrole.id);
    }
  }
  for (const t of v2Tasks) {
    if (!v2Teams.find(team => team.id === t.team)?.subroles.some(s => s.id === t.subrole)) throw new Error('Invalid task ' + t.id);
    if (t.fallbackFor && !v2Teams.some(team => team.id === t.fallbackFor)) throw new Error('Invalid fallback for ' + t.id);
  }
  for (const m of moduleList) {
    if (!v2Teams.some(t => t.id === m.teamId)) throw new Error('Unknown module team ' + m.teamId);
    unique(m.work.choices.map(x => x.id), m.work.id + ' choice');
    unique(m.work.variants.map(x => x.id), m.work.id + ' variant');
  }
}
validateBank();

export const v2Checksum = createHash('sha256').update(JSON.stringify([v2Teams, v2Tasks, v2Core, moduleList])).digest('hex');
export const v2Version = '2027-v2.1-' + v2Checksum.slice(0, 12);

export function teamTasks(activeIds = v2Teams.filter(t => t.active).map(t => t.id)) {
  const active = new Set(activeIds);
  return v2Tasks.filter(t => active.has(t.team) && (!t.fallbackFor || !active.has(t.fallbackFor)));
}

// Sort by a digest of independent item IDs, so a resumed invitation sees the same order.
function shuffled<T extends {id: string}>(items: T[], seed: string, group: string): T[] {
  return items.map(item => ({
    item, sortKey: createHash('sha256').update(JSON.stringify([v2Version, seed, group, item.id])).digest('hex'),
  })).sort((a,b) => a.sortKey.localeCompare(b.sortKey)).map(entry => entry.item);
}
function publicChoice(item: z.infer<typeof choice>) { return { id: item.id, text: item.text }; }

function publicQuestion(q: z.infer<typeof question>, seed: string) {
  return { id: q.id, prompt: q.prompt, options: shuffled(q.options, seed, q.id).map(publicChoice) };
}

// An explicit allowlist prevents new reviewer-only metadata from appearing in invitations.
export function candidateBank(seed: string, teamIds: string[] = []) {
  const teams = v2Teams.filter(t => t.active);
  const modules = teamIds.filter((teamId, i) => teams.some(t => t.id === teamId) && teamIds.indexOf(teamId) === i)
    .map(teamId => {
      const m = v2Modules[teamId];
      return {
        teamId, camera: m.camera, questions: m.questions.map(q => publicQuestion(q, seed)),
        work: {
          id: m.work.id, prompt: m.work.prompt,
          variants: shuffled(m.work.variants, seed, m.work.id + '-variants').map(publicChoice),
          choices: shuffled(m.work.choices, seed, m.work.id + '-choices').map(publicChoice),
        },
      };
    });
  return {
    version: v2Version,
    teams: teams.map(t => ({ id: t.id, name: { en: t.name_en, ar: t.name_ar }, mission: t.mission, subroles: t.subroles.map(s => ({id:s.id,name:s.name})) })),
    tasks: shuffled(teamTasks(), seed, 'tasks').map(task => ({ ...publicChoice(task), teamId: task.team })),
    core: {
      setting: v2Core.setting, issues: v2Core.issues.map(publicChoice), owners: v2Core.owners.map(publicChoice),
      followupContext: v2Core.followupContext, followup: publicQuestion(v2Core.followup, seed), handover: v2Core.handover,
    },
    modules,
  };
}
export type CandidateV2Bank = ReturnType<typeof candidateBank>;
