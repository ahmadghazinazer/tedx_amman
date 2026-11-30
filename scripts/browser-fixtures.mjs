/** Empty synthetic responses for current administration contracts. No upstream access. */
export function adminFixture(name, searchParams = new URLSearchParams()) {
  const summary = {open:0,overdue:0,blocked:0,mine:0};
  if (name === 'admin-applications') return {items:[],total:0,workshop:{revision:0,accepting:true,workshop_date:null}};
  if (name === 'application-intake') return {accepting:true,workshop_date:null};
  if (name === 'schedule' && searchParams.get('edition')==='2027') return {edition:2027,sessions:[],publishedAt:null};
  if (name === 'admin-schedule' && searchParams.get('edition')==='2027') return {
    edition:2027,revision:0,published:[],published_at:null,
    draft:[{id:'22222222-2222-4222-8222-222222222222',title:'Local keynote',time_range:'12:00–12:30',duration:'30 min',description:'Local fixture'}],
  };
  if (name === 'potential-speakers') return {speakers:[]};
  if (name === 'sponsor-outreach') return {accounts:[], history:[], proposal:null};
  if (name === 'admin-sponsorship') return {
    currentAdmin:'local-test-admin',management:true,members:[],accounts:[],meetings:[],
    tasks:[],activities:[],budget:[],funding:[],notifications:[],weekly:[],
    settings:{enabled:false,email_enabled:false,whatsapp_enabled:false,weekly_day:0,weekly_hour:8},
    period:{start:'2026-11-15',end:'2026-11-22'},connection:null,
  };
  if (name === 'admin-operations') {
    if (searchParams.get('view') === 'tasks') return {items:[],total:0,summary,owners:[],categories:['tickets','recruitment','partnerships','communications','programme','website'],writable:true};
    return {tasks:summary,signals:[],readiness:[],queue:null,rules:[],health:[],runtime:null,generatedAt:new Date().toISOString()};
  }
  if (name === 'admin-team-onboarding') return {candidates:[],rounds:[],queueEnabled:false};
  if (name === 'admin-team-communications') return {contacts:[],rules:[],queueEnabled:false,automationEnabled:false};
  if (name === 'admin-sponsor-call-requests') return {items:[],total:0,pageSize:25,owners:[],summary:{new:0,open:0,overdue:0,unassigned:0}};
  return undefined;
}
