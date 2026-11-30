// Role suggestions reflect the work a participant chose. Reviewers make the placement decision.
export const STUDIO_ROLES = [
  { id: 'operations', label: 'Operations & Logistics' },
  { id: 'attendees', label: 'Public Relations & Attendees Experience' },
  { id: 'volunteers', label: 'Volunteer Coordination' },
  { id: 'curation', label: 'Curation' },
  { id: 'production', label: 'Production & Stage' },
  { id: 'social', label: 'Digital & Social Media' },
  { id: 'design', label: 'Creative & Design' },
  { id: 'partners', label: 'Partnerships' },
  { id: 'technology', label: 'Innovation & Technology' },
  { id: 'international', label: 'International Relations' },
] as const;

type RoleId = typeof STUDIO_ROLES[number]['id'];
export interface StudioAction { id: string; label: string; role: RoleId }
export interface Station {
  id: string;
  label: string;
  brief: string;
  message: string;
  sender: string;
  decisionPrompt: string;
  actions: StudioAction[];
  update: string;
  updates: { id: string; label: string; feedback: string }[];
}

export const STUDIO_STATIONS: Station[] = [
  {
    "id": "arrival",
    "label": "Public demo 1: label for the paper exhibition.",
    "brief": "Public demo 1: brief for the paper exhibition.",
    "sender": "Public demo 1: sender for the paper exhibition.",
    "message": "Public demo 1: message for the paper exhibition.",
    "decisionPrompt": "Public demo 1: decisionPrompt for the paper exhibition.",
    "actions": [
      {
        "id": "walk",
        "label": "Handle sample display item 1.",
        "role": "production"
      },
      {
        "id": "welcome",
        "label": "Handle sample display item 2.",
        "role": "social"
      },
      {
        "id": "brief",
        "label": "Handle sample display item 3.",
        "role": "design"
      }
    ],
    "update": "Public demo 1: update for the paper exhibition.",
    "updates": [
      {
        "id": "guide",
        "label": "Add a demo note about supply 1.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "sign",
        "label": "Add a demo note about supply 2.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "relay",
        "label": "Add a demo note about supply 3.",
        "feedback": "The demo exhibit team saved your note."
      }
    ]
  },
  {
    "id": "backstage",
    "label": "Public demo 2: label for the paper exhibition.",
    "brief": "Public demo 2: brief for the paper exhibition.",
    "sender": "Public demo 2: sender for the paper exhibition.",
    "message": "Public demo 2: message for the paper exhibition.",
    "decisionPrompt": "Public demo 2: decisionPrompt for the paper exhibition.",
    "actions": [
      {
        "id": "speaker",
        "label": "Handle sample display item 1.",
        "role": "partners"
      },
      {
        "id": "cue",
        "label": "Handle sample display item 2.",
        "role": "technology"
      },
      {
        "id": "screen",
        "label": "Handle sample display item 3.",
        "role": "international"
      }
    ],
    "update": "Public demo 2: update for the paper exhibition.",
    "updates": [
      {
        "id": "load",
        "label": "Add a demo note about supply 1.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "freeze",
        "label": "Add a demo note about supply 2.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "fallback",
        "label": "Add a demo note about supply 3.",
        "feedback": "The demo exhibit team saved your note."
      }
    ]
  },
  {
    "id": "media",
    "label": "Public demo 3: label for the paper exhibition.",
    "brief": "Public demo 3: brief for the paper exhibition.",
    "sender": "Public demo 3: sender for the paper exhibition.",
    "message": "Public demo 3: message for the paper exhibition.",
    "decisionPrompt": "Public demo 3: decisionPrompt for the paper exhibition.",
    "actions": [
      {
        "id": "caption",
        "label": "Handle sample display item 1.",
        "role": "operations"
      },
      {
        "id": "graphic",
        "label": "Handle sample display item 2.",
        "role": "attendees"
      },
      {
        "id": "desk",
        "label": "Handle sample display item 3.",
        "role": "volunteers"
      }
    ],
    "update": "Public demo 3: update for the paper exhibition.",
    "updates": [
      {
        "id": "reply",
        "label": "Add a demo note about supply 1.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "partners",
        "label": "Add a demo note about supply 2.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "story",
        "label": "Add a demo note about supply 3.",
        "feedback": "The demo exhibit team saved your note."
      }
    ]
  },
  {
    "id": "village",
    "label": "Public demo 4: label for the paper exhibition.",
    "brief": "Public demo 4: brief for the paper exhibition.",
    "sender": "Public demo 4: sender for the paper exhibition.",
    "message": "Public demo 4: message for the paper exhibition.",
    "decisionPrompt": "Public demo 4: decisionPrompt for the paper exhibition.",
    "actions": [
      {
        "id": "partner",
        "label": "Handle sample display item 1.",
        "role": "curation"
      },
      {
        "id": "delegate",
        "label": "Handle sample display item 2.",
        "role": "production"
      },
      {
        "id": "floor",
        "label": "Handle sample display item 3.",
        "role": "social"
      }
    ],
    "update": "Public demo 4: update for the paper exhibition.",
    "updates": [
      {
        "id": "meet",
        "label": "Add a demo note about supply 1.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "run",
        "label": "Add a demo note about supply 2.",
        "feedback": "The demo exhibit team saved your note."
      },
      {
        "id": "brief",
        "label": "Add a demo note about supply 3.",
        "feedback": "The demo exhibit team saved your note."
      }
    ]
  }
];

export const STUDIO_TASKS: StudioAction[] = [
  {
    "id": "route",
    "label": "Organize paper exhibit sample 1.",
    "role": "volunteers"
  },
  {
    "id": "talk",
    "label": "Organize paper exhibit sample 2.",
    "role": "social"
  },
  {
    "id": "demo",
    "label": "Organize paper exhibit sample 3.",
    "role": "technology"
  },
  {
    "id": "update",
    "label": "Organize paper exhibit sample 4.",
    "role": "attendees"
  },
  {
    "id": "rota",
    "label": "Organize paper exhibit sample 5.",
    "role": "production"
  },
  {
    "id": "cue",
    "label": "Organize paper exhibit sample 6.",
    "role": "partners"
  },
  {
    "id": "welcome",
    "label": "Organize paper exhibit sample 7.",
    "role": "operations"
  },
  {
    "id": "layout",
    "label": "Organize paper exhibit sample 8.",
    "role": "curation"
  },
  {
    "id": "checkin",
    "label": "Organize paper exhibit sample 9.",
    "role": "design"
  },
  {
    "id": "guest",
    "label": "Organize paper exhibit sample 10.",
    "role": "international"
  }
];

export interface StudioAnswers {
  version: 1;
  station: string;
  tasks: string[];
  decision: string;
  pivot: string;
  reason: string;
  preferredRole: string;
  learnRole: string;
  handoff: string;
  accessNote: string;
}

export interface StudioMatch { role: string; label: string; score: number; evidence: string[] }
export const HANDOFF_LIMIT = 1200;
export const NOTE_LIMIT = 500;

export function parseStudioAnswers(input: unknown): StudioAnswers | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const a = input as Record<string, unknown>;
  if (a.version !== 1 || typeof a.station !== 'string' || typeof a.decision !== 'string') return null;
  const station = STUDIO_STATIONS.find(item => item.id === a.station);
  if (!station?.actions.some(action => action.id === a.decision)) return null;
  if (typeof a.pivot !== 'string' || !station.updates.some(update => update.id === a.pivot)) return null;
  if (typeof a.preferredRole !== 'string' || !STUDIO_ROLES.some(role => role.id === a.preferredRole)) return null;
  if (typeof a.learnRole !== 'string' || !STUDIO_ROLES.some(role => role.id === a.learnRole)) return null;
  if (!Array.isArray(a.tasks) || a.tasks.length !== 2 || new Set(a.tasks).size !== 2 ||
      !a.tasks.every(id => STUDIO_TASKS.some(task => task.id === id))) return null;
  if (typeof a.reason !== 'string' || a.reason.length > NOTE_LIMIT || !a.reason.trim()) return null;
  if (typeof a.handoff !== 'string' || a.handoff.length > HANDOFF_LIMIT || !a.handoff.trim()) return null;
  if (typeof a.accessNote !== 'string' || a.accessNote.length > NOTE_LIMIT) return null;
  return { version: 1, station: a.station, tasks: [...a.tasks], decision: a.decision, pivot: a.pivot, reason: a.reason.trim(), preferredRole: a.preferredRole, learnRole: a.learnRole, handoff: a.handoff.trim(), accessNote: a.accessNote.trim() };
}

export function scoreStudioAnswers(answers: StudioAnswers): StudioMatch[] {
  const station = STUDIO_STATIONS.find(item => item.id === answers.station);
  const choice = station?.actions.find(action => action.id === answers.decision);
  const matches = new Map<RoleId, StudioMatch>();
  function record(action: StudioAction, points: number, evidence: string) {
    const match = matches.get(action.role) ?? {
      role: action.role, label: STUDIO_ROLES.find(role => role.id === action.role)!.label, score: 0, evidence: [],
    };
    match.score += points;
    match.evidence.push(evidence);
    matches.set(action.role, match);
  }
  if (choice && station) record(choice, 2, `At ${station.label.toLowerCase()}, chose “${choice.label}”`);
  for (const task of STUDIO_TASKS.filter(item => answers.tasks.includes(item.id))) {
    record(task, 1, `Selected the task “${task.label}”`);
  }
  return Array.from(matches.values()).sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}

export function describeStudioAnswers(answers: StudioAnswers): { label: string; value: string }[] {
  const station = STUDIO_STATIONS.find(item => item.id === answers.station)!;
  return [
    { label: 'Station', value: station.label },
    { label: 'Two tasks they would take', value: answers.tasks.map(id => STUDIO_TASKS.find(task => task.id === id)!.label).join('\n') },
    { label: 'Station message', value: station.message },
    { label: 'First action', value: station.actions.find(action => action.id === answers.decision)!.label },
    { label: 'Mid-shift update', value: station.update },
    { label: 'Response to the update', value: station.updates.find(update => update.id === answers.pivot)!.label },
    { label: 'Reason for prioritizing that response', value: answers.reason },
    { label: 'Handover prompt', value: station.updates.find(update => update.id === answers.pivot)!.feedback },
    { label: 'Written handover', value: answers.handoff },
    { label: 'Preferred team', value: STUDIO_ROLES.find(role => role.id === answers.preferredRole)!.label },
    { label: 'Team they want to learn from', value: STUDIO_ROLES.find(role => role.id === answers.learnRole)!.label },
    ...(answers.accessNote ? [{ label: 'Introduction or visual description', value: answers.accessNote }] : []),
  ];
}
