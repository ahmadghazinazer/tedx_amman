import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
/** Telemetry is best-effort and never changes email eligibility, queue leases or delivery outcomes. */
export async function monitoredService(db:SupabaseClient,service:'email-dispatch'|'team-reminders',run:()=>Promise<number>) {
 const id=randomUUID(),started=new Date().toISOString();
 const record=async(status:string,processed=0)=>{try{const request=db.rpc('record_admin_service_run',{p_service:service,p_run:id,p_started:started,p_status:status,p_processed:processed});const {error}=await request.abortSignal(AbortSignal.timeout(1000));if(error)console.warn('Worker health could not be recorded.');}catch{console.warn('Worker health could not be recorded.');}};
 await record('running');
 try{const count=await run();await record('succeeded',count);return count;}
 catch(error){await record('failed');throw error;}
}
