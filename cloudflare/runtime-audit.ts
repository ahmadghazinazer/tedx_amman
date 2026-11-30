// Only bundled by the local runtime test. Never included in wrangler.main.
import worker,{ensureServerAssets} from './worker';
import { handlers } from './generated/handlers';
import { requestEvent } from './adapter';
import { generateBrandedTicketQr } from '../netlify/shared/branded-ticket-qr';
import { renderSponsorCallConfirmation, SPONSOR_CALL_CC } from '../netlify/shared/sponsor-call';
import { prepareEmailPresentation } from '../netlify/shared/email-presentation';
import { readServerAsset } from '../netlify/shared/server-assets';
import ExcelJS from 'exceljs';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import crypto from 'node:crypto';

export default {
 ...worker,
 async fetch(request: Request, env: Parameters<typeof worker.fetch>[1], context: Parameters<typeof worker.fetch>[2]) {
  const path=new URL(request.url).pathname;
  if(['/audit/imports','/audit/pdf','/audit/compatibility'].includes(path))await ensureServerAssets();
  if(path==='/audit/imports') {
   const results=[];
   for(const [name,load] of Object.entries(handlers)) {
    try{const module=await load();results.push({name,ok:typeof module.handler==='function'});}
    catch(error){results.push({name,ok:false,error:String(error)});}
   }
   return Response.json(results);
  }
  if(path==='/audit/schedules') {
   const waiting: Promise<unknown>[]=[];
   for(const cron of ['* * * * *','0 * * * *','17 2 * * *','*/5 * * * *']) await worker.scheduled({cron},env,{waitUntil:promise=>waiting.push(promise)});
   return Response.json({started:waiting.length});
  }
  if(path==='/audit/bank-reconcile') {
   const waiting: Promise<unknown>[]=[];
   await worker.scheduled({cron:'*/5 * * * *'},{...env,CF_RUN_SCHEDULES:'true'}, {waitUntil:job=>waiting.push(job)});
   await Promise.all(waiting);
   return Response.json({started:waiting.length});
  }
  if(path==='/audit/idle-dispatch') {
   const waiting:Promise<unknown>[]=[],signals:unknown[]=[];
   await worker.scheduled({cron:'* * * * *'},{...env,CF_PREVIEW_READ_ONLY:'false',CF_RUN_SCHEDULES:'true',EMAIL_DISPATCH_QUEUE:{send:async body=>{signals.push(body);}}},{waitUntil:p=>waiting.push(p)});
   return Response.json({started:waiting.length,signals:signals.length});
  }
  if(path==='/audit/idle-consumer') {
   let acked=0;
   await worker.queue({queue:'tedxamman-email-dispatch',messages:[{body:{type:'email-dispatch',at:new Date().toISOString()},ack:()=>{acked++;}}],ackAll:()=>{}},{...env,CF_PREVIEW_READ_ONLY:'false',CF_RUN_SCHEDULES:'true'});
   return Response.json({acked});
  }
  if(path==='/audit/disabled-dispatch') {
   const waiting: Promise<unknown>[]=[];
   const production={...env,CF_PREVIEW_READ_ONLY:'false',CF_RUN_SCHEDULES:'true'};
   const context={waitUntil:(promise:Promise<unknown>)=>waiting.push(promise)};
   await worker.scheduled({cron:'* * * * *'},{...production,EMAIL_JOBS_ENABLED:'false'},context);
   await worker.scheduled({cron:'0 * * * *'},{...production,EMAIL_JOBS_ENABLED:'true',TEAM_REMINDERS_ENABLED:'false'},context);
   return Response.json({started:waiting.length});
  }
  if(path==='/audit/adapter') return Response.json(await requestEvent(request));
  if(path==='/audit/pdf') {
   try {
   const { generateReceiptPDF, getPremiumTicketMediaAttachments }=await import('../netlify/functions/admin-issue-ticket');
   const qr=await generateBrandedTicketQr('123e4567-e89b-42d3-a456-426614174000');
   const pdf=await generateReceiptPDF({fullName:'Synthetic Guest',email:'test@example.test',phoneNumber:'+962790000000'},[], 'Class C Maxima',0,'SYNTHETIC-ORDER', [{base64Data:qr.base64,dbTicket:{id:'123e4567-e89b-42d3-a456-426614174000',full_name:'Synthetic Guest',ticket_type:'Class C Maxima',ticket_number:'TEST-ONLY'}}],true);
   return new Response(pdf,{headers:{'Content-Type':'application/pdf','X-QR-Bytes':String(qr.buffer.length),'X-Media-Count':String(getPremiumTicketMediaAttachments().length)}});
   } catch (error) {return Response.json({error:String(error),stack:(error as Error).stack},{status:500});}
  }
  if(path==='/audit/compatibility') {
   const workbook=new ExcelJS.Workbook();workbook.addWorksheet('Synthetic').addRow(['TEDxAmman',2027]);
   const bytes=await workbook.xlsx.writeBuffer();const roundtrip=new ExcelJS.Workbook();await roundtrip.xlsx.load(bytes);
   const password=await bcrypt.hash('synthetic-password',4);
   const signed=jwt.sign({sub:'synthetic-user'},process.env.JWT_SECRET!,{expiresIn:'60s'});
   const html=renderSponsorCallConfirmation({requestKey:crypto.randomUUID(),name:'Synthetic Sponsor',phone:'+962790000000',email:'test@example.test',company:'Test Studio',position:'Test Position',message:'Test message only'});
   const email=prepareEmailPresentation(html,'TEDxAmman test');
   const transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});
   const message=await transport.sendMail({from:'sender@example.test',to:'test@example.test',cc:SPONSOR_CALL_CC,subject:'Test only',html:email.html,text:email.text,attachments:[{filename:'qr.png',content:readServerAsset('netlify/functions/email-assets/tedxamman-qr-wordmark.png')!}]});
   return Response.json({excel:roundtrip.worksheets[0].getRow(1).getCell(2).value===2027,bcrypt:await bcrypt.compare('synthetic-password',password),jwt:typeof jwt.verify(signed,process.env.JWT_SECRET!)==='object',emailBytes:message.message.length,emailHasTheme:email.html.includes('Beyond Why'),emailCc:SPONSOR_CALL_CC,mediaBytes:readServerAsset('src/assets/tedxamman_54968990630_o.jpg')!.length});
  }
  return worker.fetch(request,env,context);
 }
};
