// Short-lived migration verification: read-only provider operations, never send mail,
// create calendar events, write application records, or initiate a payment.
interface Env { PROBE_GUARD:string; GOOGLE_CLIENT_ID:string; GOOGLE_CLIENT_SECRET:string; GOOGLE_REFRESH_TOKEN:string; GEMINI_API_KEY:string }
export default {async fetch(request:Request, env:Env):Promise<Response> {
 if(request.method!=='GET'||new URL(request.url).pathname!=='/verify'||request.headers.get('X-Probe-Guard')!==env.PROBE_GUARD) return new Response(null,{status:404});
 const result:{googleOAuth:boolean;calendarEventsRead:boolean;geminiCredentials:boolean;productionMutations:number}={googleOAuth:false,calendarEventsRead:false,geminiCredentials:false,productionMutations:0};
 try {
  const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:env.GOOGLE_REFRESH_TOKEN}),signal:AbortSignal.timeout(10000)});
  const data=await token.json() as {access_token?:string};result.googleOAuth=token.ok&&Boolean(data.access_token);
  if(result.googleOAuth){const calendar=await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1',{headers:{Authorization:`Bearer ${data.access_token}`},signal:AbortSignal.timeout(10000)});result.calendarEventsRead=calendar.ok;await calendar.body?.cancel();}
  const ai=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{headers:{'x-goog-api-key':env.GEMINI_API_KEY},signal:AbortSignal.timeout(10000)});result.geminiCredentials=ai.ok;await ai.body?.cancel();
 } catch { /* Return booleans only; no tokens or provider response bodies. */ }
 return Response.json(result,{headers:{'Cache-Control':'no-store'}});
}};
