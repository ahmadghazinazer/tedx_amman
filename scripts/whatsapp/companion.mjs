// Local-only companion. Never bundle this file, WhatsApp auth or its scoped token into a Worker.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {randomBytes,createHash} from 'node:crypto';
process.umask(0o077);
const base=process.env.TEDX_WHATSAPP_STATE_DIR||path.join(os.homedir(),'.local/share/tedx-whatsapp');
const relay=process.env.TEDX_WHATSAPP_RELAY_ROOT||path.join(base,'relay-v0.4.3');
const configPath=process.env.TEDX_WHATSAPP_COMPANION_CONFIG||path.join(os.homedir(),'.config/tedx-cloudflare/whatsapp-companion.json');
const socketPath=path.join(base,'companion.sock'),lockPath=path.join(base,'companion.pid');
await fs.mkdir(base,{recursive:true,mode:0o700});
try{const old=Number(await fs.readFile(lockPath,'utf8'));try{process.kill(old,0);process.exit(0);}catch(error){if(error.code!=='ESRCH')throw error;await fs.unlink(lockPath);}}catch(error){if(error.code!=='ENOENT')throw error;}
await fs.writeFile(lockPath,String(process.pid),{flag:'wx',mode:0o600});
await fs.unlink(socketPath).catch(error=>{if(error.code!=='ENOENT')throw error;});
const {WhatsAppRuntime}=await import(pathToFileURL(path.join(relay,'plugins/whatsapp-relay/scripts/runtime.mjs')));
const {resolvePhoneKeyFromJid}=await import(pathToFileURL(path.join(relay,'plugins/whatsapp-relay/scripts/controller-config.mjs')));
const runtime=new WhatsAppRuntime({logLevel:'silent'});await runtime.initialize();
const startedAt=Date.now();let busy=false,stopping=false;let lastError=null;
const journal=path.join(base,'website-send-journal.json');
const incomingDir=path.join(base,'incoming-queue');await fs.mkdir(incomingDir,{recursive:true,mode:0o700});
async function exchange(action,input){
 const config=JSON.parse(await fs.readFile(configPath,'utf8'));
 const origin=new URL(config.origin);const localFixture=process.env.NODE_ENV==='test'&&origin.protocol==='http:'&&origin.hostname==='127.0.0.1';
 if(origin.origin!==config.origin||(!['https://tedxamman.org','http://localhost:8892'].includes(config.origin)&&!localFixture)||!/^wa_[a-f0-9]{64}$/.test(config.token))throw Error('Invalid companion configuration');
 const res=await fetch(config.origin+'/.netlify/functions/whatsapp-bridge',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.token},body:JSON.stringify({action,input}),signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!res.ok)throw Error('Workspace request failed: '+res.status);return res.json();
}
async function saveJournal(value){await fs.writeFile(journal+'.next',JSON.stringify(value),{mode:0o600});await fs.rename(journal+'.next',journal);}
async function clearJournal(){await fs.unlink(journal).catch(e=>{if(e.code!=='ENOENT')throw e;});}
async function poll(){
 if(busy||stopping)return {status:stopping?'STOPPING':'BUSY'};busy=true;
 try{
  let pending;try{pending=JSON.parse(await fs.readFile(journal,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(pending){const result=pending.result||{id:pending.job.id,lease:pending.job.lease,status:'REVIEW',error:'Local send interrupted; reconcile before any retry'};await exchange('finish',result);await clearJournal();}
  for(const file of (await fs.readdir(incomingDir)).filter(f=>f.endsWith('.json')).slice(0,5)){const input=JSON.parse(await fs.readFile(path.join(incomingDir,file),'utf8'));await exchange('inbound',input);await fs.unlink(path.join(incomingDir,file)).catch(e=>{if(e.code!=='ENOENT')throw e;});}
  if(runtime.hasSavedCreds()&&runtime.summary().status!=='connected')await runtime.ensureConnected(20000).catch(()=>{});
  const summary=runtime.summary();const number=String(summary.user?.id||'').split(':')[0].split('@')[0];const connected=summary.status==='connected'&&number==='962790492074';
  const {job}=await exchange('poll',{connected});lastError=null;
  if(!job||!connected)return {status:connected?'IDLE':'DISCONNECTED'};
  await saveJournal({job,phase:'claimed',createdAt:new Date().toISOString()});
  let result;
  try{
   const matches=await runtime.socket.onWhatsApp(job.phone);const jid=job.phone+'@s.whatsapp.net';
   if(!matches?.some(m=>m.exists&&m.jid===jid))result={id:job.id,lease:job.lease,status:'FAILED',error:'Phone number was not verified on WhatsApp; confirm it before a new message.'};
   else{
    const providerId=randomBytes(16).toString('hex').toUpperCase();await saveJournal({job,phase:'sending',providerId});
    await runtime.socket.sendMessage(jid,{text:job.body,linkPreview:null},{messageId:providerId});
    result={id:job.id,lease:job.lease,status:'SENT',providerId};
   }
  }catch{result={id:job.id,lease:job.lease,status:'REVIEW',error:'Delivery result uncertain; check WhatsApp before sending again.'};}
  await saveJournal({job,result,phase:'result'});const finished=await exchange('finish',result);await clearJournal();
  return {status:'PROCESSED',messageId:job.id,outcome:finished.status||result.status};
 }catch{lastError='Website connection unavailable; outbox will resume after reconnection.';return {status:'UNAVAILABLE',error:lastError};}finally{busy=false;}
}
// Only new direct business messages are forwarded. No automatic replies, history dump or command execution.
let inboundChain=Promise.resolve();
runtime.on('messages.upsert',payload=>{
 if(payload.type!=='notify')return;
 for(const m of payload.messages||[]){
  if(m.key?.fromMe||!m.key?.id||!m.key.remoteJid||!/@(?:s\.whatsapp\.net|lid)$/.test(m.key.remoteJid))continue;
  const stamp=Number(m.messageTimestamp?.low??m.messageTimestamp??0)*1000;if(stamp&&stamp<startedAt-60000)continue;
  const message=m.message?.ephemeralMessage?.message||m.message||{};const attachment=!!(message.documentMessage||message.imageMessage||message.videoMessage||message.audioMessage);
  const text=message.conversation||message.extendedTextMessage?.text||message.documentMessage?.caption||message.imageMessage?.caption||'';
  const filename=String(message.documentMessage?.fileName||'attachment').slice(0,180);
  const body=(attachment?`[Attachment received: ${filename}. Review in WhatsApp before adding it to an organizer record.]\n${text}`:text).slice(0,4000);if(!body.trim())continue;
  inboundChain=inboundChain.then(async()=>{const phone=await resolvePhoneKeyFromJid(m.key.remoteJid);if(!/^[1-9][0-9]{9,14}$/.test(phone||''))return;const input={phone,name:String(m.pushName||'WhatsApp contact').slice(0,160),providerId:m.key.id,body,attachment};const file=path.join(incomingDir,createHash('sha256').update(m.key.id).digest('hex')+'.json');await fs.writeFile(file+'.next',JSON.stringify(input),{mode:0o600});await fs.rename(file+'.next',file);await exchange('inbound',input);await fs.unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e;});}).catch(()=>{lastError='An incoming reply could not sync. It remains available in WhatsApp.';});
 }
});
async function localTool(name,args={}){
 if(name==='whatsapp_auth_status'){const s=runtime.summary();return `status: ${s.status}\ncredentials: ${s.hasCreds?'present':'missing'}\nuser: ${s.user?.id||'not connected'}\nrecent_chat_count: ${s.recentChatCount}\nwebsite_connection: ${lastError||'available'}\nphone_control: disabled`;}
 if(name==='whatsapp_process_outbox'){
  if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length)throw Error('Outbox processing takes no recipient, message or other arguments.');
  // Manual dispatch uses the same single-job audited claim, eligibility,
  // phone verification and durable journal as the unchanged minute timer.
  return JSON.stringify(await poll());
 }
 if(name==='whatsapp_start_auth'){const s=await runtime.startAuthFlow();if(s.status==='connected')return `WhatsApp is already connected as ${s.user?.id||'unknown'}.`;return 'Scan with WhatsApp Business → Settings → Linked Devices → Link a Device\n\n```text\n'+s.qrText+'\n```';}
 if(name==='whatsapp_list_chats')return JSON.stringify(runtime.store.listChats({limit:Math.min(100,args.limit||20),query:args.query,unreadOnly:!!args.unreadOnly}));
 const resolved=runtime.store.resolveChat({chatId:args.chatId,chatName:args.chatName});if(!resolved.match)throw Error(resolved.candidates.length>1?'Multiple chats match; specify the exact chat id.':'Chat not in local cache.');
 if(name==='whatsapp_read_messages')return JSON.stringify(runtime.store.getMessages(resolved.match.id,Math.min(100,args.limit||20)));
 if(name==='whatsapp_sync_history')return JSON.stringify(await runtime.syncChatHistory({chatId:resolved.match.id,count:Math.min(50,args.count||50)}));
 if(name==='whatsapp_send_message'){
  if(typeof args.text!=='string'||!args.text.trim()||args.text.length>4000)throw Error('Text must contain 1–4,000 characters.');
  const socket=await runtime.ensureConnected();if(String(socket.user?.id||'').split(':')[0].split('@')[0]!=='962790492074')throw Error('Unexpected sender account');await socket.sendMessage(resolved.match.id,{text:args.text,linkPreview:null});return `Sent message to ${resolved.match.displayName} (${resolved.match.id}).`;
 }
 throw Error('Unsupported local tool');
}
const server=http.createServer(async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/tool'){res.writeHead(404);res.end();return;}
 try{const chunks=[];let n=0;for await(const chunk of req){n+=chunk.length;if(n>16000)throw Error('Request too large');chunks.push(chunk);}const {name,args}=JSON.parse(Buffer.concat(chunks).toString());const text=await localTool(name,args);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({content:[{type:'text',text}],isError:false}));}
 catch(error){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({content:[{type:'text',text:error.message?.slice(0,300)||'Local WhatsApp request failed.'}],isError:true}));}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socketPath,resolve);});await fs.chmod(socketPath,0o600);
const interval=setInterval(()=>void poll(),60000);void poll();
async function stop(){stopping=true;clearInterval(interval);runtime.closing=true;runtime.socket?.end(undefined);await fs.unlink(lockPath).catch(()=>{});server.close();process.exit(0);}
process.on('SIGTERM',()=>void stop());process.on('SIGINT',()=>void stop());
