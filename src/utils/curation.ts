export const CURATION_STAGES = ['new','researching','contacted','reviewing','invited','confirmed','declined','withdrawn'] as const;
export type CurationStage = typeof CURATION_STAGES[number];
export const CURATION_STAGE_LABELS: Record<CurationStage,string> = {new:'New lead',researching:'Researching',contacted:'Contacted',reviewing:'Under review',invited:'Invited',confirmed:'Confirmed',declined:'Declined',withdrawn:'Withdrawn'};
export const CURATION_PILLARS = ['','yps','tech','self'] as const;
export type CurationPillar = typeof CURATION_PILLARS[number];
export const CURATION_PILLAR_LABELS: Record<CurationPillar,string> = {'':'Not assigned',yps:'Beyond YPS',tech:'Beyond Intelligence',self:'Beyond Self'};
export const CURATION_TASK_STATUSES = ['todo','in_progress','blocked','done'] as const;
export type CurationTaskStatus = typeof CURATION_TASK_STATUSES[number];
export const CURATION_TASK_PRIORITIES = ['normal','high','critical'] as const;
export const CURATION_MEETING_STATUSES = ['draft','scheduling','scheduled','completed','cancelled','review'] as const;
export interface CurationMember {admin_id:string;name:string;email:string;role:string;active:boolean;email_enabled:boolean;whatsapp_enabled:boolean;whatsapp_contact_id:string|null}
export interface CurationCandidate {id:string;name:string;email:string;phone:string;organization:string;title:string;topic:string;pillar:CurationPillar;stage:CurationStage;owner_id:string|null;owner_name:string|null;next_followup_at:string|null;next_action:string;notes:string;source_nomination_id:string|null;version:number;created_at:string;updated_at:string}
export interface CurationTask {id:string;candidate_id:string|null;candidate_name:string|null;title:string;description:string;owner_id:string|null;owner_name:string|null;due_at:string|null;status:CurationTaskStatus;priority:typeof CURATION_TASK_PRIORITIES[number];version:number;created_at:string;updated_at:string}
export interface CurationGuest {email:string;name:string}
export interface CurationMeeting {id:string;candidate_id:string|null;candidate_name:string|null;title:string;starts_at:string;ends_at:string;location:string;meeting_url:string;google_url:string;agenda:string;notes:string;outcome:string;status:typeof CURATION_MEETING_STATUSES[number];participant_ids:string[];guests:CurationGuest[];google_event_id:string;version:number;created_at:string;updated_at:string;responses?:Record<string,string>;last_synced_at?:string|null}
export interface CurationActivity {id:string;admin_id:string;actor_name:string;candidate_id:string|null;candidate_name:string|null;task_id:string|null;meeting_id:string|null;action:string;body:string;created_at:string}
export interface CurationNomination {id:string;reference:string;nominee_first_name:string;nominee_last_name:string;nominee_email:string;unique_idea:string;categories:string[];status:string;created_at:string;imported_candidate_id:string|null}
export interface CurationNotification {id:string;kind:string;channel:string;status:string;due_at:string;created_at?:string;recipient_name?:string;body?:string;last_error?:string;[key:string]:unknown}
export interface CurationReport {
 viewer:{id:string;name:string;role:string;management:boolean};
 members:CurationMember[];
 summary:{candidates:number;activeCandidates:number;confirmed:number;followupsDue:number;openTasks:number;overdueTasks:number;upcomingMeetings:number;mine:number;reviewMeetings:number};
 candidates:CurationCandidate[];tasks:CurationTask[];meetings:CurationMeeting[];activity:CurationActivity[];notifications:CurationNotification[];nominations:CurationNomination[];
 calendar:{available:boolean;status:string;[key:string]:unknown};
}
