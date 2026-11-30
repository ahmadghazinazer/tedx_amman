/** Stable public filename stem used by both the original recordings and the private voice pack. */
export function voiceClipId(text: string, locale: 'en' | 'ar') {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return `${locale}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}
