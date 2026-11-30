import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';

test('legacy and current registry forms preserve or explicitly remove TED links, and changed broadcast counts stop queueing', async () => {
  process.env.SUPABASE_URL='https://fixture.example.test';
  process.env.SUPABASE_SERVICE_ROLE_KEY='fixture';
  process.env.JWT_SECRET='fixture-admin-communications';
  process.env.EMAIL_JOBS_ENABLED='true';
  const adminId='00000000-0000-4000-8000-000000000001', memberId='00000000-0000-4000-8000-000000000002';
  const admin={id:adminId,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true,page_access:null};
  const token=jwt.sign({id:adminId,username:admin.username,role:admin.role,sessionVersion:1},process.env.JWT_SECRET,{issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'10m'});
  const ted={icon:'ted',href:'https://www.ted.com/profiles/123456'};
  const member={id:memberId,name:'Member',role:'Volunteer',tier:3,status:'active',links:[ted],image_url:'',updated_at:'2026-01-01T12:00:00Z'};
  let updates: unknown[] = [], recipientReads = 0;
  const original=globalThis.fetch;
  globalThis.fetch=async(input,init)=>{
    const url=new URL(String(input instanceof Request?input.url:input));
    if (url.pathname.endsWith('/admin_users')) return Response.json([admin]);
    if (url.pathname.endsWith('/team_members')) return Response.json([member]);
    if (url.pathname.endsWith('/rpc/admin_mutate_team_member')) {
      const rpc=JSON.parse(String(init?.body));
      assert.equal(rpc.p_expected, member.updated_at);
      updates=rpc.p_fields.links;
      return Response.json(member);
    }
    if (url.pathname.endsWith('/tickets')) {
      recipientReads++;
      return Response.json([{id:1,email:'one@example.org'}, {id:2,email:'two@example.org'}]);
    }
    throw Error('Unexpected external call during fixture');
  };
  try {
    const {handler:registry}=await import('../netlify/functions/admin-team');
    const {handler:broadcast}=await import('../netlify/functions/admin-broadcast');
    const event=(method:string,body:object)=>({headers:{authorization:'Bearer '+token},httpMethod:method,body:JSON.stringify(body),queryStringParameters:{},isBase64Encoded:false}) as never;
    const post=async(handler:typeof registry,method:string,body:object)=>await handler(event(method,body),{} as never,()=>{}) as {statusCode:number;body:string};
    const edit={id:memberId,action:'update_details',bio:'Updated',links:[]};
    assert.equal((await post(registry,'PUT',edit)).statusCode,200);
    assert.deepEqual(updates,[ted]);
    assert.equal((await post(registry,'PUT',{...edit,tedProfile:''})).statusCode,200);
    assert.deepEqual(updates,[]);
    const res=await post(broadcast,'POST',{subject:'Team',message:'A test message',audience:'ALL',requestKey:memberId,expectedRecipientCount:1});
    assert.equal(res.statusCode,409);
    assert.equal(JSON.parse(res.body).code,'AUDIENCE_CHANGED');
    assert.equal(recipientReads,1);
  } finally {globalThis.fetch=original;}
});
