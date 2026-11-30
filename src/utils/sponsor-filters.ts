import type {SponsorAccount} from './sponsorship';
export const sponsorDay=(iso:string|number)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
export function inSponsorDateRange(iso:string,range:string,now=Date.now()){
 if(range==='all')return true;
 const start=Date.parse(sponsorDay(now)+'T00:00:00+03:00'),end=start+(range==='today'?1:range==='week'?7:30)*86400000,value=Date.parse(iso);
 return value>=start&&value<end;
}
export const sponsorNeedsFollowup=(a:SponsorAccount,now=Date.now())=>!a.import_review&&!['Completed','Declined','On Hold'].includes(a.stage)&&!!a.next_followup_at&&Date.parse(a.next_followup_at)<now;
export interface SponsorFilters {query:string;owner:string;stage:string;priority:string;followup:string;sort:string}
export function filterSponsorAccounts(accounts:SponsorAccount[],filters:SponsorFilters,now=Date.now()){
 const q=filters.query.trim().toLocaleLowerCase(),ranks=['Critical','High','Medium','Low'];
 const filtered=accounts.filter(a=>(!q||[a.company_name,a.contact_name,a.industry,a.notes,a.contact_email,a.next_action].join(' ').toLocaleLowerCase().includes(q))&&(filters.owner==='all'||filters.owner==='unassigned'&&!a.owner_id||a.owner_id===filters.owner)&&(filters.stage==='all'||filters.stage==='review'&&a.import_review||a.stage===filters.stage)&&(filters.priority==='all'||filters.priority==='urgent'&&['High','Critical'].includes(a.priority)||a.priority===filters.priority)&&(filters.followup==='all'||filters.followup==='overdue'&&sponsorNeedsFollowup(a,now)||filters.followup==='no-date'&&!a.next_followup_at||['today','week'].includes(filters.followup)&&!a.import_review&&!['Completed','Declined','On Hold'].includes(a.stage)&&!!a.next_followup_at&&inSponsorDateRange(a.next_followup_at,filters.followup,now)));
 return filtered.sort((a,b)=>filters.sort==='name'?a.company_name.localeCompare(b.company_name):filters.sort==='updated'?Date.parse(b.updated_at)-Date.parse(a.updated_at):filters.sort==='priority'?ranks.indexOf(a.priority)-ranks.indexOf(b.priority)||a.company_name.localeCompare(b.company_name):(a.next_followup_at?Date.parse(a.next_followup_at):Infinity)-(b.next_followup_at?Date.parse(b.next_followup_at):Infinity)||a.company_name.localeCompare(b.company_name));
}
