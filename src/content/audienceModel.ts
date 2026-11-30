export interface AudienceModelRow {
  id: string;
  label: string;
  count: number;
  /** Planning target in percentage points, distinct from a headcount's calculated share. */
  targetPercent?: number;
}

export const audienceDemoNotice = 'Demo data · Fictional figures for testing reports';

export function audienceSourceNote2025(_reportPeriod: string) {
  return [
    { text: 'Synthetic demonstration data. ', bold: true },
    { text: 'Figures and organizations are fictional examples for testing the reporting workflow.' },
  ];
}

export interface AudienceIndustry extends AudienceModelRow {
  organizations: AudienceModelRow[];
}

export interface AudienceModel2025 {
  edition: 2025;
  /** Compatibility discriminator for cached dashboard clients. */
  status: 'illustrative';
  reportingBasis: 'demonstration' | 'provider-confirmed';
  preparedBy: string;
  reportPeriod: string;
  total: number;
  namedForeignCountries: number;
  primary: AudienceModelRow[];
  universities: AudienceModelRow[];
  schools: AudienceModelRow[];
  schoolAgeAllocation: AudienceModelRow[];
  industries: AudienceIndustry[];
  technologyRevision: { previousCount: number; reallocatedCount: number };
  technologyFocus: { label: string; organizations: string; opportunity: string }[];
  partnerOpportunities: { label: string; audienceEvidence: string; objective: string }[];
  partnershipPolicy: { label: string; url: string; note: string };
  verificationChecks: { item: string; status: string; evidence: string }[];
  age: AudienceModelRow[];
  gender: AudienceModelRow[];
  geography: AudienceModelRow[];
  international: AudienceModelRow[];
  vip: { id: string; label: string; roles: AudienceModelRow[] }[];
  notes: {
    age: string;
    gender: string;
    primary: string;
    education: string;
    schools: string;
    industries: string;
    technology: string;
    finance: string;
    consulting: string;
    geography: string;
    vip: string;
    verification: string;
  };
}
