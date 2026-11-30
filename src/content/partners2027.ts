/** Existing package categories, in the order requested by management. */
export const PARTNER_PACKAGES_2027 = [
  { id: 'vip-premium', label: 'VIP Premium Sponsor', number: '01' },
  { id: 'industry-exclusive', label: 'Industry Exclusive', number: '02' },
  { id: 'official', label: 'Official Sponsors', number: '03' },
  { id: 'supporting', label: 'Supporting Sponsors', number: '04' },
] as const;

export type PartnerPackage2027 = typeof PARTNER_PACKAGES_2027[number]['id'];
export interface ConfirmedPartner2027 {
  id: 'psut';
  name: string;
  abbreviation: string;
  package: PartnerPackage2027;
  role: string;
  website: string;
  description: string;
}

/** Confirmed by TEDxAmman management on 10 November 2026. */
export const CONFIRMED_PARTNERS_2027 = [
  {
    id: 'psut',
    name: 'Princess Sumaya University for Technology',
    abbreviation: 'PSUT',
    package: 'official',
    role: 'Educational Partner',
    website: 'https://psut.edu.jo/',
    description: 'Returning as our Educational Partner for TEDxAmman 2027.',
  },
] as const satisfies readonly ConfirmedPartner2027[];

export const CONFIRMED_PARTNERS_2027_TEXT = CONFIRMED_PARTNERS_2027
  .map(partner => `${partner.name} (${partner.abbreviation}) — official ${partner.role} for TEDxAmman 2027.`)
  .join(' ');
