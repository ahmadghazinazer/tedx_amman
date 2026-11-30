import type { AudienceModel2025 } from '../../content/audienceModel';
import type { CommunitySelection, summarizeCommunity } from '../../content/partnerCommunityFit';
import type { PARTNER_SECTORS_2025 } from '../../content/partnerPresentation2025';

export interface PartnerMeetingReport {
  model: AudienceModel2025;
  partnerName: string;
  targetAudience: string;
  sector: (typeof PARTNER_SECTORS_2025)[number];
  selection: CommunitySelection;
  community: ReturnType<typeof summarizeCommunity>;
  benchmarkPercent?: number;
}
