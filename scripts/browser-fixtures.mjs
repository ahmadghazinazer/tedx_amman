/** Empty synthetic responses for current administration contracts. No upstream access. */
export function adminFixture(name, searchParams = new URLSearchParams()) {
  const summary = {open:0,overdue:0,blocked:0,mine:0};
  if (name === 'potential-speakers') return {speakers:[]};
  if (name === 'admin-operations') {
    if (searchParams.get('view') === 'tasks') return {items:[],total:0,summary,owners:[],categories:['tickets','recruitment','partnerships','communications','programme','website'],writable:true};
    return {tasks:summary,signals:[],readiness:[],queue:null,rules:[],health:[],runtime:null,generatedAt:new Date().toISOString()};
  }
  if (name === 'admin-team-onboarding') return {candidates:[],rounds:[],queueEnabled:false};
  if (name === 'admin-team-communications') return {contacts:[],rules:[],queueEnabled:false,automationEnabled:false};
  if (name === 'admin-sponsor-call-requests') return {items:[],total:0,pageSize:25,owners:[],summary:{new:0,open:0,overdue:0,unassigned:0}};
  return undefined;
}
