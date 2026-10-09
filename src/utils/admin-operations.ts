export const TASK_CATEGORIES = ['tickets','recruitment','partnerships','communications','programme','website'] as const;
export type TaskCategory = typeof TASK_CATEGORIES[number];
export const TASK_LABELS: Record<TaskCategory,string> = {tickets:'Attendees & ticketing',recruitment:'Team & recruitment',partnerships:'Partnerships',communications:'Communications',programme:'Programme',website:'Website'};
export const TASK_STATES = ['todo','in_progress','blocked','done','archived'] as const;
export const TASK_STATE_LABELS = {todo:'To do',in_progress:'In progress',blocked:'Blocked',done:'Done',archived:'Archived'};
export interface OperationTask {
  id:string; title:string; description:string; category:TaskCategory; status:typeof TASK_STATES[number];
  priority:'normal'|'high'|'critical'; owner_id:string|null; owner_name:string|null; due_date:string|null;
  version:number; created_at:string; updated_at:string; completed_at:string|null;
}
export interface TaskOwner {id:string; name:string; categories:TaskCategory[]}
export interface OperationSignal {key:string; title:string; count:number; path:string; detail:string; severity:'attention'|'urgent'|'info'}
export function ammanDate(now=new Date()) {return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function taskOverdue(task: Pick<OperationTask,'due_date'|'status'>,today=ammanDate()) {return Boolean(task.due_date && task.due_date<today && !['done','archived'].includes(task.status));}
export const TASK_TEMPLATES: {id:string; name:string; category:TaskCategory; title:string; description:string; priority:OperationTask['priority']}[] = [
  {id:'partner',name:'Partner follow-up',category:'partnerships',title:'Arrange a partnership conversation',description:'Review the enquiry, agree a call time, record the next step and update the sponsor pipeline.',priority:'high'},
  {id:'briefing',name:'Team briefing',category:'recruitment',title:'Prepare the next team briefing',description:'Confirm department responsibilities, briefing material and the next check-in with the organizing team.',priority:'normal'},
  {id:'speaker',name:'Speaker preparation',category:'programme',title:'Review a speaker’s stage readiness',description:'Confirm participation status, talk outline, coaching, presentation assets and technical requirements.',priority:'high'},
  {id:'admission',name:'Admission readiness',category:'tickets',title:'Review ticketing and admission readiness',description:'Check capacity, payment reconciliation, QR scanning, duplicate admission controls and staff briefing.',priority:'high'},
  {id:'campaign',name:'Communication review',category:'communications',title:'Review the next audience communication',description:'Check recipients, current event facts, consent, preview and delivery status before any send.',priority:'normal'},
  {id:'publish',name:'Website review',category:'website',title:'Review public page readiness',description:'Check current event copy, links, images, mobile layout and page state before publication.',priority:'normal'},
];
