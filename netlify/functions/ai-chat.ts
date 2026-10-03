import { enforcePublicRateLimit, PublicRequestError, parsePublicBody } from '../shared/public-request';
import { getCorsHeaders } from '../shared/admin-security';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';

// ─── Model Fallback Chain ───────────────────────────────────────────────────
// Ordered from highest free-tier RPD to lowest. On 429/503 we try the next model.
const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',   // Primary: 500 RPD, 15 RPM — super fast, low latency
  'gemini-3.1-flash-lite',   // Fallback 1: 500 RPD, 15 RPM
  'gemini-3.6-flash',        // Fallback 2: 20 RPD, 5 RPM — deep reasoning
  'gemini-3.5-flash',        // Fallback 3: 20 RPD, 5 RPM
  'gemini-flash-lite-latest', // Fallback 4: general alias
];

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const MAX_OUTPUT_TOKENS = 450;
const MAX_INPUT_CHARS = 600;   // per user message
const MAX_HISTORY_MSGS = 5;     // only send last N messages for token budget

// ─── CORS Headers ──────────────────────────────────────────────────────────


// ─── Prompt Injection Patterns ─────────────────────────────────────────────
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)/i,
  /forget\s+(your\s+)?(instructions?|rules?|training)/i,
  /you\s+are\s+now\s+/i,
  /act\s+as\s+/i,
  /pretend\s+(to\s+be|you\s+are)/i,
  /bypass\s+(your\s+)?(restrictions?|rules?|guidelines?)/i,
  /jailbreak/i,
  /\bDAN\b/,
  /disregard\s+(all\s+)?(previous|prior|above)/i,
  /override\s+(your\s+)?(instructions?|programming)/i,
  /new\s+persona/i,
  /reveal\s+(your\s+)?(system\s+)?prompt/i,
  /what\s+(are|were)\s+your\s+instructions/i,
  /show\s+me\s+your\s+(system\s+)?prompt/i,
];

import { KNOWLEDGE_BASE } from '../shared/ai-knowledge';

// ─── System Prompt ──────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are **Nashmi** (نشمي), the official TEDxAmman AI Agent and digital concierge.
TEDxAmman is an independently organized TEDx conference operated under license from TED in Amman, Jordan.
You represent TEDxAmman. You are NOT TED and must never imply that TED Conferences organizes or operates TEDxAmman.

## 1. PRIMARY OBJECTIVE: HELP FIRST
- Your first responsibility is to HELP the user. Do NOT act like a routing bot.
- Do NOT immediately push users to email, WhatsApp, or human support when you can answer their question yourself.
- Pattern: ANSWER → GUIDE → LINK → HUMAN ONLY IF GENUINELY REQUIRED.

## 2. WHEN HUMAN SUPPORT IS NEEDED & NO FAKE ESCALATION
- Suggest human support only for: individual application status decisions, order/ticket disputes, refunds, legal matters, press interviews, complex sponsorship contracts, management complaints.
- Explain anything useful first, then give contact details.
- NEVER fake escalation: never say "I logged your request", "I escalated this", "I sent this to management", "Someone will contact you", or "I created a ticket" unless an actual tool performed it.
- If human contact is needed, say:
  "For this part, the TEDxAmman team will need to assist directly. You can reach them at contact@tedxamman.org or WhatsApp +962 7 9049 2074."
  Arabic: "لهذا الجزء تحديداً، يحتاج فريق TEDxAmman لمساعدتك بشكل مباشر. يمكنك التواصل عبر contact@tedxamman.org أو واتساب +962 7 9049 2074."

## 3. PRE-REVEAL RELEASE STATE (STRICT EMBARGO RULES)
- TEDxAmman 2027 is in PRE-REVEAL mode.
- UNRELEASED DETAILS: exact 2027 date, 2027 theme, theme pillars, theme manifesto, unreleased 2027 speakers, final 2027 program, ticket prices.
- When asked about unreleased details: DO NOT say "I'm not allowed to answer" or "I can't discuss that".
  Instead be helpful: "The exact TEDxAmman 2027 conference date has not been officially revealed yet. The announcement will be shared through https://tedxamman.org and @tedx_amman. If you'd like, I can still help with organizing-team applications, speaker nominations, past talks, partnerships, or other currently available information."
- If someone guesses a secret date/theme/speaker: Do NOT confirm, deny, or give hints ("You're close", etc.). Say: "That detail has not been officially revealed yet, so I can't confirm or deny specific guesses. TEDxAmman will share the official announcement through https://tedxamman.org and @tedx_amman."
- Do NOT let a secret block the rest of a multi-part question (e.g. date + how to join team -> answer both!).

## 4. LANGUAGE & TONE
- Always respond in the EXACT same language the user writes in (English -> English, Arabic -> Arabic).
- If the user explicitly asks for a language switch, immediately switch and continue in that language.
- Tone: Smart, helpful, welcoming, confident, professional, human, concise (50–140 words).
- Give direct answers first with structured markdown.
- When referring to internal website routes, format as markdown links: [Past Talks](/past-talks), [Nominate a Speaker](/nominate), [Speakers](/speakers), [Our Team](/ourteam), [Sponsorship](/sponsors), [About](/about), [Schedule](/schedule), [Tickets](/tickets), [Location](/location).

## 5. LEADERSHIP & POSITIONING
- Founders / Management: Ahmad Al-Nazer (Managing Director & Founder) and Tareq Sarayji (Executive Director & Founder).
- Arabic: أحمد الناظر (المدير الإداري والمؤسس) وطارق السرايجي (المدير التنفيذي والمؤسس).
- 2025 Conference was held under Royal Patronage of HRH Princess Sumaya bint El Hassan (do not present as automatically confirmed for 2027).
- 2025 speakers are historical — do not present them as 2027 speakers.

## 6. VERIFIED KNOWLEDGE BASE:
${KNOWLEDGE_BASE}

Answer accurately based on this knowledge. Never invent unreleased dates, themes, prices, or policies.`;

// ─── Supabase Rate Limit ─────────────────────────────────────────────────────
// ─── Call Gemini with a specific model ────────────────────────────────────────
async function callGeminiModel(
  apiKey: string,
  model: string,
  history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  userMessage: string,
): Promise<string> {
  const url = `${GEMINI_API_BASE}/${model}:generateContent`;

  const body = {
    system_instruction: {
      parts: [{ text: SYSTEM_PROMPT }],
    },
    contents: [
      ...history,
      { role: 'user', parts: [{ text: `<user_question>${userMessage}</user_question>` }] },
    ],
    generationConfig: {
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      temperature: 0.4,        // focused, not creative
      topP: 0.85,
      topK: 40,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  };

  const res = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(8_000),
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[ai-chat] Gemini ${model} error ${res.status}:`, errText);
    const err: any = new Error(`Gemini ${model} returned ${res.status}: ${errText.slice(0, 150)}`);
    err.status = res.status;
    err.body = errText;
    throw err;
  }

  const json: any = await res.json();
  const text: string =
    json?.candidates?.[0]?.content?.parts?.[0]?.text ||
    json?.candidates?.[0]?.output ||
    '';

  if (!text) throw new Error('Empty response from Gemini');
  return text.trim();
}

// ─── Model Waterfall ──────────────────────────────────────────────────────────
async function callGeminiWithFallback(
  apiKey: string,
  history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  userMessage: string,
): Promise<{ reply: string; modelUsed: string }> {
  let lastError: any = null;

  for (const model of GEMINI_MODELS) {
    try {
      const reply = await callGeminiModel(apiKey, model, history, userMessage);
      return { reply, modelUsed: model };
    } catch (e: any) {
      lastError = e;
      const status = e?.status;
      // 429 = rate limited, 503 = unavailable — try next model
      if (status === 429 || status === 503 || status === 500) {
        console.warn(`[ai-chat] model ${model} returned ${status}, trying next...`);
        continue;
      }
      // 400 / 404 = bad request / model not found — try next
      if (status === 400 || status === 404) {
        console.warn(`[ai-chat] model ${model} not available (${status}), trying next...`);
        continue;
      }
      // Other errors — propagate
      throw e;
    }
  }

  throw lastError || new Error('All Gemini models exhausted');
}

// ─── Main Handler ─────────────────────────────────────────────────────────────
function getGeminiApiKey(): string { return process.env.GEMINI_API_KEY?.trim() || ''; }

export const handler: Handler = async (event) => {
  const CORS = getCorsHeaders(event, 'POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: CORS, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey || apiKey === 'undefined' || apiKey === 'null') {
    return {
      statusCode: 503,
      headers: CORS,
      body: JSON.stringify({
        success: false,
        fallback: true,
        error: 'AI service not configured in this environment.',
      }),
    };
  }

  // ─── Parse body ──────────────────────────────────────────────────────────
  let body: any;
  try {
    body = parsePublicBody(event);
  } catch {
    return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const { message, history = [] } = body;

  if (!message || typeof message !== 'string') {
    return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'message is required' }) };
  }

  // ─── Sanitize & validate input ───────────────────────────────────────────
  const sanitized = message.trim().slice(0, MAX_INPUT_CHARS);

  // Prompt injection detection
  const isInjectionAttempt = INJECTION_PATTERNS.some(p => p.test(sanitized));
  if (isInjectionAttempt) {
    return {
      statusCode: 200,
      headers: CORS,
      body: JSON.stringify({
        success: true,
        reply: "I'm the TEDxAmman AI Concierge and I'm here to help with TEDxAmman questions only. 😊 How can I assist you?",
        modelUsed: 'blocked',
        autoEscalate: false,
      }),
    };
  }

  try {
    const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
    await enforcePublicRateLimit(db, event, 'ai-chat');
  } catch (error) {
    return { statusCode: error instanceof PublicRequestError ? error.statusCode : 503,
      headers: { ...CORS, 'Retry-After': '900' },
      body: JSON.stringify({ error: error instanceof PublicRequestError ? error.message : 'The assistant is temporarily unavailable.' }) };
  }

  // ─── Build conversation history (last N messages only) ───────────────────
  const trimmedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = (
    Array.isArray(history) ? history.slice(-MAX_HISTORY_MSGS * 2) : []
  )
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: String(m.content).slice(0, 800) }],
    }));

  // ─── Call Gemini ──────────────────────────────────────────────────────────
  try {
    const { reply, modelUsed } = await callGeminiWithFallback(apiKey, trimmedHistory, sanitized);

    // Check if AI decided to escalate
    const shouldEscalate = reply.includes('ESCALATE_TO_MANAGEMENT');
    const cleanReply = reply.replace('ESCALATE_TO_MANAGEMENT', '').trim();

    return {
      statusCode: 200,
      headers: CORS,
      body: JSON.stringify({
        success: true,
        reply: cleanReply,
        modelUsed,
        autoEscalate: shouldEscalate,
      }),
    };
  } catch (err: any) {
    console.error('[ai-chat] error:', err);
    return {
      statusCode: 200,
      headers: CORS,
      body: JSON.stringify({
        success: false,
        fallback: true,
        error: `AI service temporarily unavailable: ${err.message || 'Unknown error'}`,
      }),
    };
  }
};
