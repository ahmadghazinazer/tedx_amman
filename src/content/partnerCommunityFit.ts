import type { AudienceModel2025, AudienceModelRow } from './audienceModel';
import type { PartnerSectorId } from './partnerPresentation2025';

export type CommunityDimension = 'affiliation' | 'age' | 'geography';
export type CommunitySelection = { dimension: CommunityDimension; ids: string[] };

export function communityRows(model: AudienceModel2025, dimension: CommunityDimension): AudienceModelRow[] {
  if (dimension === 'age') {
    return model.age.map(({ id, label, count }) => ({ id, label: `Aged ${label}`, count }));
  }
  if (dimension === 'geography') {
    return [...model.geography.filter(row => row.id === 'jordan'), ...model.international];
  }

  const universities = model.universities.map(({ id, label, count }) => {
    const abbreviation = label.match(/\(([A-Z]+)\)$/)?.[1];
    const institution = label.replace(/^Other /, 'other ');
    return {
      id: `university-${id}`,
      label: abbreviation ? `${abbreviation} students` : `Students from ${institution}`,
      count,
    };
  });
  const schools = model.primary.filter(row => row.id === 'school')
    .map(({ id, count }) => ({ id, label: 'Grade 11–12 students', count }));
  const industries = model.industries.map(({ id, label, count }) => ({
    id: `industry-${id}`,
    label: id === 'education' || id === 'other-guests' ? label : `${label} affiliates`,
    count,
  }));
  return [...universities, ...schools, ...industries];
}

export function suggestedSelection(model: AudienceModel2025, sector: PartnerSectorId): CommunitySelection {
  if (sector === 'international') {
    return { dimension: 'geography', ids: model.international.map(row => row.id) };
  }

  const affiliations = communityRows(model, 'affiliation');
  if (sector === 'general' || sector === 'education') {
    const students = affiliations.filter(row => row.id.startsWith('university-') || row.id === 'school');
    return { dimension: 'affiliation', ids: students.map(row => row.id) };
  }

  const sectorIds: Record<typeof sector, string[]> = {
    finance: ['industry-finance'],
    fintech: ['industry-technology', 'industry-finance'],
    technology: [...model.universities.slice(0, 3).map(row => 'university-' + row.id), 'industry-technology'],
    telecommunications: ['industry-technology'],
    'professional-services': ['industry-consulting'],
    mobility: ['industry-travel'],
    development: ['industry-un-agencies'],
    b2b: [],
  };
  return { dimension: 'affiliation', ids: affiliations.filter(row => sectorIds[sector].includes(row.id)).map(row => row.id) };
}

export function summarizeCommunity(model: AudienceModel2025, selection: CommunitySelection) {
  const ids = new Set(selection.ids);
  const rows = communityRows(model, selection.dimension).filter(row => ids.has(row.id));
  const count = rows.reduce((total, row) => total + row.count, 0);
  return { rows, count, share: model.total > 0 ? count / model.total : 0 };
}
