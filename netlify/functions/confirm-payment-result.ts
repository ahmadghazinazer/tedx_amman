import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { getCorsHeaders } from '../shared/admin-security';
import { enforcePublicRateLimit, parsePublicBody, PublicRequestError } from '../shared/public-request';
import { bankEnvironment } from '../shared/card-gateway';
import { resultVerification, verifyBoundResult } from '../shared/bae-signatures';
import { readBaeTransaction } from '../shared/bae-webhook';

export const handler: Handler = async event => {
  const headers = {...getCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control':'no-store','Content-Type':'application/json'};
  const reply = (statusCode: number, body: object) => ({statusCode, headers, body:JSON.stringify(body)});
  if (event.httpMethod === 'OPTIONS') return {statusCode:204,headers,body:''};
  if (event.httpMethod !== 'POST') return reply(405,{error:'Method not allowed.'});
  try {
    const mode = bankEnvironment(process.env);
    const profile = mode && resultVerification(process.env.ETIHAD_RESULT_VERIFICATION, mode);
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    if (!profile || !url || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return reply(503,{error:'Payment confirmation is temporarily unavailable.'});
    }
    const {sessionId,signedResult} = parsePublicBody(event, 65536);
    if (typeof sessionId !== 'string' || !/^PS-[A-F0-9]{16,64}$/.test(sessionId) || typeof signedResult !== 'string') {
      throw new PublicRequestError('A payment session and signed result are required.');
    }
    const db = createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY);
    await enforcePublicRateLimit(db,event,'confirm-payment-result',undefined,{ip:30,global:300});
    const {data:session,error} = await db.from('payment_sessions').select('bae_result_jwk,consumed_by_order')
      .eq('session_id',sessionId).eq('bae_environment',mode).maybeSingle();
    if (error) throw new Error('Payment storage unavailable.');
    if (!session?.bae_result_jwk || !session.consumed_by_order) throw new PublicRequestError('Payment session unavailable.',409);
    let transaction;
    try {
      transaction = readBaeTransaction(verifyBoundResult(signedResult,profile,session.bae_result_jwk));
    } catch {
      throw new PublicRequestError('The bank result could not be verified for this reservation.',422);
    }
    const {data:state,error:recordError} = await db.rpc('record_bae_signed_result',{
      p_session_id:sessionId, p_transaction_id:transaction.transactionId, p_status:transaction.status,
      p_response_code:transaction.responseCode, p_approval_code:transaction.approvalCode,
      p_amount:transaction.amount, p_currency:transaction.currency,
    });
    if (recordError || !['paid','failed','pending','review'].includes(state)) throw new Error('Payment confirmation unavailable.');
    const paymentStatus = state === 'paid' ? 'PAID' : state === 'failed' ? 'DECLINED' : 'PENDING';
    return reply(200,{paymentStatus});
  } catch (error) {
    if (error instanceof PublicRequestError) return reply(error.statusCode,{error:error.message});
    return reply(503,{error:'Payment confirmation is temporarily unavailable. Keep your order reference.'});
  }
};
