import test from 'node:test';import assert from 'node:assert/strict';
import {filterSponsorAccounts,inSponsorDateRange,sponsorDay,sponsorNeedsFollowup} from '../src/utils/sponsor-filters';
import type {SponsorAccount} from '../src/utils/sponsorship';
const now=Date.parse('2026-10-21T22:30:00Z');
test('today and seven-day planning windows follow the Amman calendar across UTC midnight',()=>{
 assert.equal(sponsorDay(now),'2026-10-22');
 assert.equal(inSponsorDateRange('2026-10-21T21:01:00Z','today',now),true);
 assert.equal(inSponsorDateRange('2026-10-21T20:59:00Z','today',now),false);
 assert.equal(inSponsorDateRange('2026-10-28T20:59:00Z','week',now),true);
 assert.equal(inSponsorDateRange('2026-10-28T21:00:00Z','week',now),false);
});
test('follow-up filters exclude archived and unreviewed imports and combine owner, priority and contact search',()=>{
 const base={id:'active',company_name:'Arab Bank',owner_id:'qasem',stage:'Follow-Up',priority:'High',contact_name:'Partner contact',contact_email:'contact@example.test',industry:'Banking',notes:'',next_action:'Call regarding proposal',next_followup_at:'2026-10-21T09:00:00Z',import_review:false,updated_at:'2026-10-21T10:00:00Z'} as SponsorAccount;
 const records=[base,{...base,id:'closed',stage:'Completed'},{...base,id:'review',import_review:true},{...base,id:'other',owner_id:'other'},{...base,id:'unassigned',owner_id:null}];
 const filters={query:'  CONTACT@example.test ',owner:'qasem',stage:'all',priority:'High',followup:'overdue',sort:'name'};
 assert.deepEqual(filterSponsorAccounts(records,filters,now).map(a=>a.id),['active']);
 assert.equal(filterSponsorAccounts([base,{...base,id:'critical',priority:'Critical'}],{...filters,priority:'urgent'},now).length,2);assert.equal(sponsorNeedsFollowup(records[1],now),false);assert.equal(sponsorNeedsFollowup(records[2],now),false);
 assert.deepEqual(filterSponsorAccounts(records,{...filters,owner:'unassigned'},now).map(a=>a.id),['unassigned']);
 assert.equal(filterSponsorAccounts(records,{...filters,query:'not present'},now).length,0);
});
