export interface EmailDispatchEnv {
 CF_PREVIEW_READ_ONLY:string;CF_RUN_SCHEDULES:string;EMAIL_JOBS_ENABLED?:string;
 EMAIL_DISPATCH_QUEUE?:{send(body:{type:'email-dispatch';at:string}):Promise<unknown>};
}
export interface DispatchBatch {queue:string;messages:readonly {body:unknown;ack():void}[];ackAll():void}
const enabled=(env:EmailDispatchEnv)=>env.CF_PREVIEW_READ_ONLY==='false'&&env.CF_RUN_SCHEDULES==='true'&&env.EMAIL_JOBS_ENABLED==='true';
export async function publishEmailDispatch(env:EmailDispatchEnv,context:{waitUntil(promise:Promise<unknown>):void}){
 if(!enabled(env))return;
 if(!env.EMAIL_DISPATCH_QUEUE)throw new Error('Email dispatch queue is not configured.');
 const signal=env.EMAIL_DISPATCH_QUEUE.send({type:'email-dispatch',at:new Date().toISOString()});
 context.waitUntil(signal);await signal;
}
export async function consumeEmailDispatch(batch:DispatchBatch,env:EmailDispatchEnv,run:()=>Promise<void>){
 if(!enabled(env)){batch.ackAll();return;}
 if(batch.queue!=='tedxamman-email-dispatch')throw new Error('Unexpected delivery queue.');
 for(const message of batch.messages){
  const body=message.body as {type?:unknown;at?:unknown}|null;
  const time=typeof body?.at==='string'?Date.parse(body.at):NaN;
  if(body?.type!=='email-dispatch'||!Number.isFinite(time)||Date.now()-time>300000||time>Date.now()+60000){message.ack();continue;}
  await run();message.ack();
 }
}
