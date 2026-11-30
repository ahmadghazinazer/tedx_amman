import type { HandlerEvent } from '@netlify/functions';

export async function handler(event: HandlerEvent) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain', Allow: 'GET' };
  return event.httpMethod === 'GET'
    ? {statusCode:200,headers,body:'OK'}
    : {statusCode:405,headers,body:''};
}
