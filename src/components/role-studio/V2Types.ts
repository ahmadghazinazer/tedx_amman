import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';

export type V2Locale = 'en' | 'ar';
export interface V2Judgment { most: string; least: string; elapsedMs?: number }
export interface V2ModuleAnswer {
  judgments: Record<string, V2Judgment>;
  work: { variant: string; choice: string; text: string };
}
export interface V2Draft {
  locale: V2Locale;
  consent: { accepted: boolean; age: 'adult' | 'minor' | ''; guardian: boolean };
  profile: {
    hours: number | null; weekdayEvenings: boolean; weekends: boolean; eventWeek: boolean;
    languages: string[]; returning: boolean | null; skills: string[]; help: string;
  };
  picks: { love: string[]; avoid: string[] };
  core: {
    radio: Record<string, { action: 'handle' | 'delegate' | 'wait'; owner: string }>;
    judgment: V2Judgment; handover: string;
  };
  modules: Record<string, V2ModuleAnswer>;
  camera: { photo: string | null; video: string | null; written: string; enabled: boolean };
  debrief: { ranked: string[]; learn: string; lead: boolean | null };
}
export interface V2Invitation {
  version: 2; name: string; expiresAt: string; status: 'invited' | 'submitted' | 'reviewed';
  bank: CandidateV2Bank; stage: number; revision: number; draft: Partial<V2Draft> | null;
}
export type V2Session = V2Invitation;
export const emptyModule = (): V2ModuleAnswer => ({ judgments: {}, work: { variant: '', choice: '', text: '' } });
export const emptyV2Draft = (): V2Draft => ({
  locale: 'en', consent: { accepted: false, age: '', guardian: false },
  profile: { hours: null, weekdayEvenings: false, weekends: false, eventWeek: false, languages: [], returning: null, skills: [], help: '' },
  picks: { love: [], avoid: [] }, core: { radio: {}, judgment: { most: '', least: '' }, handover: '' }, modules: {},
  camera: { photo: null, video: null, written: '', enabled: false }, debrief: { ranked: [], learn: '', lead: null },
});

export const skillOptions = [
  ['design','Design tools','أدوات التصميم'], ['video','Video editing','مونتاج الفيديو'], ['driving','Driving licence','رخصة قيادة'],
  ['first_aid','First-aid training','تدريب على الإسعاف الأولي'], ['speaking','Public speaking','التحدّث أمام الجمهور'],
  ['sales','Sales or outreach','المبيعات أو التواصل مع الشركاء'], ['coding','Coding','البرمجة'], ['writing','Writing','الكتابة'], ['events','Event logistics','تنظيم الفعاليات'],
];
