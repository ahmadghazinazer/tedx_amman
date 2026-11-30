import type { CandidateV2Bank } from '../../../netlify/shared/role-studio-v2-bank';
import { emptyModule, type V2Draft, type V2Invitation } from './V2Types';
import type { Translate } from './V2Fields';

type BankModule = CandidateV2Bank['modules'][number];

export function stageError(stage: number, draft: V2Draft, bank: V2Invitation['bank'], t: Translate, files: { photo: File | null; video: File | null }): string {
  if (stage === 0 && (!draft.consent.accepted || !draft.consent.age || (draft.consent.age === 'minor' && !draft.consent.guardian))) return t('Confirm your consent to start the rehearsal.', 'أكّد موافقتك لبدء المناوبة.');
  if (stage === 1 && (draft.profile.hours === null || !Number.isInteger(draft.profile.hours) || draft.profile.hours < 0 || draft.profile.hours > 100 || !draft.profile.languages.length || draft.profile.returning === null || !draft.profile.help.trim())) return t('Enter your weekly hours (0–100), select a working language, answer about past experience and tell us how you help your friends.', 'أدخل عدد ساعاتك الأسبوعية (٠–١٠٠)، واختر لغة للعمل، وأجب عن خبرتك السابقة وكيف تساعد أصدقاءك.');
  if (stage === 2 && (draft.picks.love.length !== 5 || draft.picks.avoid.length !== 2)) return t('Choose exactly five tasks you would like and two you would rather avoid.', 'اختر بالضبط خمس مهام ترغب بها ومهمتين تفضّل تجنّبهما.');
  if (stage === 3) {
    if (bank.core.issues.some(issue => !draft.core.radio[issue.id]?.action || (draft.core.radio[issue.id].action === 'delegate' && !draft.core.radio[issue.id].owner))) return t('Sort all four calls and name someone for every handoff.', 'صنّف النداءات الأربعة وحدّد المسؤول عن كل مهمة تحيلها.');
    if (!draft.core.judgment.most || !draft.core.judgment.least || !draft.core.handover.trim()) return t('Choose the most and least effective responses, then write your handover.', 'اختر الردّ الأكثر فاعلية والأقل فاعلية، ثم اكتب رسالة تسليم المناوبة.');
  }
  if (stage === 5) {
    if (!draft.camera.enabled) return t('Confirm that you agree to share your roster photo and video to continue.', 'أكّد موافقتك على مشاركة صورة بطاقتك والفيديو للمتابعة.');
    const photo = draft.camera.photo || files.photo;
    const video = draft.camera.video || files.video;
    if (!photo && !video) return t('Add your roster photo and video response to continue.', 'أضف صورة بطاقتك وإجابتك المصوّرة للمتابعة.');
    if (!photo) return t('Add your roster photo to continue.', 'أضف صورة بطاقتك للمتابعة.');
    if (!video) return t('Add your video response to continue.', 'أضف إجابتك المصوّرة للمتابعة.');
  }
  if (stage === 6 && (draft.debrief.ranked.filter(Boolean).length !== 3 || new Set(draft.debrief.ranked).size !== 3 || !draft.debrief.learn || draft.debrief.lead === null)) return t('Choose three different teams, a team to learn from and your preference for leading.', 'اختر ثلاثة فرق مختلفة، وفريقاً تودّ التعلّم منه، وحدّد رغبتك في قيادة مجموعة.');
  return '';
}

export function moduleError(module: BankModule | undefined, answers: V2Draft['modules'], t: Translate): string {
  if (!module) return t('We could not load your two team exercises. Reopen your invitation to try again.', 'تعذّر تحميل تمريني الفريقين. أعِد فتح دعوتك وحاول مجدداً.');
  const value = answers[module.teamId] ?? emptyModule();
  if (module.questions.some(q => !value.judgments[q.id]?.most || !value.judgments[q.id]?.least)) return t('For each situation, choose one most and one least effective response.', 'اختر لكل موقف ردّاً أكثر فاعلية وآخر أقل فاعلية.');
  if ((module.work.variants.length && !value.work.variant) || (module.work.choices.length && !value.work.choice) || !value.work.text.trim()) return t('Complete the work sample and include a written response.', 'أكمل المهمة التطبيقية وأضف ردّك المكتوب.');
  return '';
}
