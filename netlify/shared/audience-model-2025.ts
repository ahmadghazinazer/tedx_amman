import type { AudienceIndustry, AudienceModel2025, AudienceModelRow } from '../../src/content/audienceModel';

function group(id: string, label: string, count: number): AudienceModelRow {
  return { id, label, count };
}

function industry(id: string, label: string, organizations: AudienceModelRow[]): AudienceIndustry {
  return { ...group(id, label, organizations.reduce((total, row) => total + row.count, 0)), organizations };
}

// Fictional values for exercising the dashboard and its report exports in the public project.
export const audienceModel2025: AudienceModel2025 = {
  edition: 2025,
  status: 'illustrative',
  reportingBasis: 'demonstration',
  preparedBy: 'Public example',
  reportPeriod: 'Demo dataset',
  total: 240,
  namedForeignCountries: 11,
  primary: [
    group('university', 'University students', 80),
    group('school', 'Grade 11–12 school students', 30),
    group('technology', 'Technology & telecom affiliates', 38),
    group('other-named', 'Other named organizations', 82),
    group('other-guests', 'Other organizations and guests', 10),
  ],
  universities: [
    group('campus-a', 'Demo University A', 33),
    group('campus-b', 'Demo University B', 20),
    group('campus-c', 'Demo University C', 13),
    group('campus-d', 'Demo University D', 8),
    group('other-universities', 'Other example universities', 6),
  ],
  schools: [
    group('school-a', 'Demo School A', 8),
    group('school-b', 'Demo School B', 6),
    group('school-c', 'Demo School C', 5),
    group('school-d', 'Demo School D', 4),
    group('school-e', 'Demo School E', 4),
    group('other-schools', 'Other example schools', 3),
  ],
  schoolAgeAllocation: [
    group('school-age-16-17', 'School students aged 16–17', 14),
    group('school-age-18', 'School students aged 18', 16),
  ],
  industries: [
    industry('technology', 'Technology & telecommunications', [
      group('demo-cloud', 'Demo Cloud Services', 12),
      group('demo-network', 'Demo Networks', 11),
      group('demo-software', 'Demo Software Works', 9),
      group('demo-gaming', 'Demo Games Studio', 6),
    ]),
    industry('finance', 'Banking & financial services', [
      group('demo-bank', 'Demo Community Bank', 16),
      group('demo-payments', 'Demo Payments', 8),
    ]),
    industry('consulting', 'Consulting & professional services', [
      group('demo-advisory', 'Demo Advisory', 9),
      group('demo-research', 'Demo Research Services', 6),
    ]),
    industry('travel', 'Travel & aviation', [group('demo-travel', 'Demo Travel Group', 12)]),
    industry('education', 'Education employees', [group('campus-a-employees', 'Demo University A employees', 11)]),
    industry('un-agencies', 'Development organizations', [group('demo-development', 'Demo Development Group', 9)]),
    industry('media', 'Media', [group('demo-media', 'Demo News Network', 6)]),
    industry('pharmaceuticals', 'Pharmaceuticals', [group('demo-life-sciences', 'Demo Life Sciences', 5)]),
    industry('other-guests', 'Other organizations and guests', [group('other-guests', 'Other organizations and guests', 10)]),
  ],
  technologyRevision: { previousCount: 24, reallocatedCount: 14 },
  technologyFocus: [
    { label: 'Cloud and networking', organizations: 'Demo Cloud Services and Demo Networks', opportunity: 'Cloud platforms and infrastructure' },
    { label: 'Software and gaming', organizations: 'Demo Software Works and Demo Games Studio', opportunity: 'Workshops and graduate recruitment' },
  ],
  partnerOpportunities: [
    { label: 'Banks', audienceEvidence: 'Example student and finance groups', objective: 'Age-appropriate financial education' },
    { label: 'Technology companies', audienceEvidence: 'Example campus and technology groups', objective: 'Graduate recruitment and workshops' },
    { label: 'Travel companies', audienceEvidence: 'Example international and travel groups', objective: 'Travel information and hospitality' },
  ],
  partnershipPolicy: {
    label: 'Official TEDx sponsorship guide',
    url: 'https://www.ted.com/tedx/organizer-guide/plan-budget-and-fundraise',
    note: 'Focus partnerships on offstage activities and audience benefit. TEDx retains editorial control.',
  },
  verificationChecks: [
    { item: 'Audience counts', status: 'Synthetic demo data', evidence: 'Public sample dataset' },
    { item: 'Percentages', status: 'Calculated from fictional counts', evidence: 'Demo report source tables' },
    { item: 'Organization names', status: 'Fictional examples', evidence: 'Public sample dataset' },
  ],
  age: [
    group('age-16-17', '16–17', 14),
    group('age-18-24', '18–24', 60),
    group('age-25-34', '25–34', 62),
    group('age-35-44', '35–44', 53),
    group('age-45-70', '45–70', 51),
  ],
  gender: [
    group('female', 'Female attendees', 121),
    group('male', 'Male attendees', 119),
  ],
  geography: [
    group('jordan', 'Jordan', 154),
    group('mena', 'Four-country regional group', 41),
    group('other-international', 'Other international attendees', 45),
  ],
  international: [
    group('mena', 'Four-country regional group', 41),
    group('us', 'United States', 14),
    group('canada', 'Canada', 9),
    group('spain', 'Spain', 8),
    group('uk', 'United Kingdom', 6),
    group('italy', 'Italy', 4),
    group('germany', 'Germany', 2),
    group('sudan', 'Sudan', 2),
  ],
  vip: [
    { id: 'ted', label: 'Programme representation', roles: [
      group('ted-global', 'Programme representatives', 6),
      group('tedx-global', 'Event network representatives', 3),
    ] },
    { id: 'corporate', label: 'Corporate leadership', roles: [
      group('ceos', 'Company CEOs', 12), group('executives', 'Executive-level attendees', 43),
    ] },
    { id: 'public-leadership', label: 'Public leadership', roles: [
      group('ministers', 'Public officials', 2), group('ambassadors', 'Diplomatic guests', 3),
      group('government-executives', 'Government executives', 5), group('royal', 'Protocol guests', 2),
    ] },
  ],
  notes: {
    age: 'Age bands show how separate groups appear in the report.',
    gender: 'The demo uses two sample reporting categories.',
    primary: 'Each fictional attendee is counted in one primary group.',
    education: 'Campus names and counts are fictional.',
    schools: 'School names and counts are fictional.',
    industries: 'Guests in the final row have no separately listed affiliation.',
    technology: 'Counts are grouped by fictional employer affiliation.',
    finance: 'Counts are grouped by fictional employer affiliation.',
    consulting: 'Counts are grouped by fictional employer affiliation.',
    geography: '',
    vip: '',
    verification: 'This synthetic data demonstrates the reporting workflow. It does not describe the conference audience.',
  },
};
