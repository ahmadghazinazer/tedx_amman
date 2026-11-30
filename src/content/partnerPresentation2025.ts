export type PresentationSource = { label: string; url: string };

const archive: PresentationSource = {
  label: 'TEDxAmman 2025 archive',
  url: '/legacy#in-the-room',
};

const psut: PresentationSource = {
  label: 'PSUT post-event report',
  url: 'https://psut.edu.jo/en/news/hrh-princess-sumaya-bint-el-hassan-patronises-2025-edition-of-tedxamman-at-the-roman-theatre',
};

export const PARTNER_PRESENTATION_2025 = {
  edition: 2025,
  reportTitle: 'TEDxAmman 2025 Conference & Audience Report',
  archiveUrl: 'https://tedxamman.org/legacy',
  date: '4 October 2025',
  location: 'Roman Theatre, Amman',
  theme: 'The Power of Why?',
  introduction: 'People from Jordan and abroad gathered in downtown Amman for talks, live performances and conversations about purpose, resilience and leadership.',
  sources: { archive, psut },
};

export type AudienceDimensionId = 'age' | 'gender' | 'location' | 'profession' | 'interests';

type AudienceDimension = {
  id: AudienceDimensionId;
  label: string;
};

export const AUDIENCE_DIMENSIONS_2025: readonly AudienceDimension[] = [
  { id: 'age', label: 'Age groups' },
  { id: 'gender', label: 'Gender' },
  { id: 'profession', label: 'Professions and sectors' },
  { id: 'location', label: 'Where people came from' },
  { id: 'interests', label: 'Interests' },
];

export type DigitalMetricValue = {
  platform: string;
  value: number;
  source: PresentationSource;
  period: string;
};

type DigitalMetric = {
  id: 'views' | 'reach' | 'engagement';
  label: string;
  description: string;
  data: readonly DigitalMetricValue[];
};

export const DIGITAL_METRICS_2025: readonly DigitalMetric[] = [
  { id: 'views', label: 'Video views', description: 'Views of 2025 talks, highlights and related videos.', data: [] },
  { id: 'reach', label: 'Accounts reached', description: 'Accounts reached by 2025 event content, as reported by each platform.', data: [] },
  { id: 'engagement', label: 'Interactions', description: 'Platform-reported interactions with 2025 event posts.', data: [] },
];

export type PartnerSectorId =
  | 'general'
  | 'education'
  | 'finance'
  | 'fintech'
  | 'technology'
  | 'telecommunications'
  | 'professional-services'
  | 'mobility'
  | 'development'
  | 'b2b'
  | 'international';

type PartnerSector = {
  id: PartnerSectorId;
  label: string;
  audience: string;
  dimensionId: AudienceDimensionId;
  activation: string;
  measurement: string;
};

/** Discussion prompts for prospective partners. */
export const PARTNER_SECTORS_2025: readonly PartnerSector[] = [
  {
    id: 'general',
    label: 'Any sector',
    audience: 'Use the audience breakdown to find groups that match your organisation’s priorities.',
    dimensionId: 'age',
    activation: 'Create an offstage activity where guests can explore a topic both communities care about.',
    measurement: 'Activity participation and attendee feedback.',
  },
  {
    id: 'education',
    label: 'Education',
    audience: 'Explore outreach to university students and Grade 11–12 students. The school group includes minors.',
    dimensionId: 'profession',
    activation: 'Offer an age-appropriate skills workshop or university guidance activity.',
    measurement: 'Activity participation and self-reported learning.',
  },
  {
    id: 'finance',
    label: 'Banks',
    audience: 'Explore financial education for students alongside networking for finance-sector professionals and executives. School students include minors.',
    dimensionId: 'profession',
    activation: 'Run an offstage budgeting activity for students. Keep credit offers and commercial lead collection away from minors.',
    measurement: 'Activity completions, usefulness ratings and separate voluntary engagement among eligible adults.',
  },
  {
    id: 'fintech',
    label: 'Fintech & payments',
    audience: 'Explore product education for young adults and potential merchant relationships with technology-affiliated professionals.',
    dimensionId: 'age',
    activation: 'Offer an offstage digital payments demonstration and invite interested adults to opt in to follow-up.',
    measurement: 'Demo participation and qualified adult opt-ins.',
  },
  {
    id: 'technology',
    label: 'Technology companies',
    audience: 'Explore graduate recruitment, developer community engagement and technology education for students and sector professionals.',
    dimensionId: 'profession',
    activation: 'Create an offstage, hands-on technology or AI activity with opportunities for adult attendees to learn about developer communities and graduate programmes.',
    measurement: 'Activity completions and voluntary follow-up from adults interested in developer or graduate programmes.',
  },
  {
    id: 'telecommunications',
    label: 'Telecommunications',
    audience: 'Explore digital inclusion and connectivity programmes that may be relevant to students and young adults.',
    dimensionId: 'age',
    activation: 'Set up an offstage activity showing how people can use accessible connectivity tools in everyday settings.',
    measurement: 'Participation and attendee feedback on accessibility and usefulness.',
  },
  {
    id: 'professional-services',
    label: 'Professional services',
    audience: 'Explore talent, professional learning and business relationships with executives and attendees from consulting and professional services.',
    dimensionId: 'profession',
    activation: 'Facilitate an offstage problem-solving activity around a practical professional topic.',
    measurement: 'Participation and voluntary follow-up interest from adult attendees.',
  },
  {
    id: 'mobility',
    label: 'Travel & aviation',
    audience: 'Explore how to improve travel and hospitality for international visitors and connect with travel-sector professionals.',
    dimensionId: 'location',
    activation: 'Improve the arrival experience with accessible wayfinding, local travel information or visitor resources.',
    measurement: 'Use of the arrival service and attendee feedback.',
  },
  {
    id: 'development',
    label: 'UN agencies & development partners',
    audience: 'Explore youth development and civic participation with students, development-sector affiliates and public-sector guests.',
    dimensionId: 'profession',
    activation: 'Offer an offstage, age-appropriate activity where attendees can develop practical ideas for a local community need.',
    measurement: 'Participation and anonymised feedback on what attendees learned or want to do next.',
  },
  {
    id: 'b2b',
    label: 'Premium brands',
    audience: 'Explore hospitality opportunities for executives, international attendees and distinguished guests.',
    dimensionId: 'profession',
    activation: 'Plan an offstage hospitality activity led by the organising team. Arrange introductions with guests who choose to take part.',
    measurement: 'Hospitality participation and feedback from guests who choose to share it.',
  },
  {
    id: 'international',
    label: 'International partners',
    audience: 'Explore how your organisation can build relationships with guests from Jordan and abroad.',
    dimensionId: 'location',
    activation: 'Create a meeting point where local and international attendees can exchange ideas about a shared topic.',
    measurement: 'Participation by geography when attendees choose to share it.',
  },
];
