import type { ShiftText } from '../../src/lib/role-studio-shift';
import type { V2Dimension } from './role-studio-v2-bank';
import { v2Modules } from './role-studio-v2-bank';

// Synthetic exhibit board for public development. Live exercises are maintained separately.
const t = (en: string, ar: string): ShiftText => ({ en, ar });
const idle = { evidence: {}, queue: 0 };
const delivered = t('The exhibit desk has your update.', 'استلم مكتب المعرض تحديثك.');
const cards = [
  {id:'A',label:t('Green labels','ملصقات خضراء')},
  {id:'B',label:t('Blue labels','ملصقات زرقاء')},
  {id:'C',label:t('Paper clips','مشابك ورق')},
  {id:'D',label:t('Folders','ملفات')},
];
function slot(label: ShiftText, accepts: string[], dimension: V2Dimension) {
  return {
    label, accepts, dimension,
    hit: t('The container is ready.', 'الحاوية جاهزة.'),
    miss: t('The exhibit team requests a second check.', 'طلب فريق المعرض التحقق مرة أخرى.'),
  };
}
function board(name: ShiftText, first: string) {
  return {
    name, cards, brief:t('Use the supply note to prepare two containers.', 'استخدم مذكرة اللوازم لتحضير حاويتين.'),
    slots:[
      slot(t('Label packet','حزمة الملصقات'),[first],'CLR'),
      slot(t('Clip supply','علبة المشابك'),['C'],'OWN'),
    ],
    sources:[{
      name:t('Supply note','مذكرة اللوازم'),
      body: first==='A'
        ? t('The first container needs green labels. The second takes paper clips.', 'تحتاج الحاوية الأولى ملصقات خضراء والثانية مشابك ورق.')
        : t('The first container now needs blue labels. Keep paper clips in the second.', 'الحاوية الأولى تحتاج الآن ملصقات زرقاء. احتفظ بالمشابك في الثانية.'),
    }],
  };
}
const deskNames = {
  curation:t('Demonstration table','طاولة العرض'),
  partnerships:t('Supply desk','مكتب اللوازم'),
  swat:t('Room desk','مكتب القاعة'),
  social:t('Design desk','مكتب التصميم'),
} as const;
export type DeskId = keyof typeof deskNames;
export type TeamId = DeskId | 'cx';
export const teamDesks = Object.fromEntries(Object.entries(deskNames).map(([id, name]) => [id,board(name,'A')]));
export const deskUpdates = Object.fromEntries(Object.entries(deskNames).map(([id, name]) => [id,board(name,'B')]));
export function deskBoard(id: DeskId, variant: number) {
  return (variant % 2 ? deskUpdates : teamDesks)[id];
}
export function deskScenes(id: DeskId) {
  const desk = teamDesks[id];
  const { questions, work } = v2Modules[id];
  const q = questions[0];
  const choices=work.choices.length ? work.choices : work.variants;
  const workLabel=t('Send your demo update','أرسل التحديث التجريبي');
  return [
    {id:id+'.board', section:'team', kind:'board', title:t('Prepare the exhibit supplies','حضّر لوازم المعرض'), speaker:desk.name, message:desk.brief, options:[]},
    {id:id+'.interrupt', section:'team', kind:'reply',title:t('Exhibition update','تحديث المعرض'), speaker:desk.name, message:q.prompt, options:q.options.map((o,i)=>({
      id:o.id,label:o.text,outcome:t('The exhibit desk received choice '+(i+1)+'.','استلم المكتب الخيار '+(i+1)+'.'),evidence:o.values,queue:0,
    }))},
    {id:id+'.work',section:'team',kind:'work',title:workLabel,speaker:desk.name,message:work.prompt,options:
      (choices.length?choices.map(o=>({id:o.id,label:o.text})):[{id:'send',label:workLabel}])
        .map(o=>({...o,...idle,outcome:delivered}))},
  ];
}
