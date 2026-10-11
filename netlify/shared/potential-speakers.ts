export const POTENTIAL_IMAGE_KEYS = ['amjad','daniela','mo','macklemore','alaa','rana','omar-hatamleh','joe','omar-farooq','hussam','maan','yasar','rawaa','ronaldo','unfpa'];
export function potentialSpeakerInput(body: Record<string, unknown>) {
  const text = (key: string, max: number, required = false) => {
    if (typeof body[key] !== 'string' || body[key].trim().length > max || (required && !body[key].trim())) throw new Error(`Invalid ${key.replace('_', ' ')}.`);
    return body[key].trim();
  };
  const name = text('name',160,true), title = text('title',300,true);
  const bio = text('bio',8000), connection = text('connection',2000);
  const image_key = text('image_key',80), image_url = text('image_url',1200);
  if (image_key && !POTENTIAL_IMAGE_KEYS.includes(image_key)) throw new Error('Invalid portrait key.');
  if (image_url) {
    let url: URL;
    try { url = new URL(image_url); } catch { throw new Error('Use a valid HTTPS photo URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use a valid HTTPS photo URL.');
  }
  if (!image_key && !image_url && !body.imageBase64) throw new Error('A portrait photo is required.');
  if (!Array.isArray(body.pillars) || !body.pillars.length || body.pillars.length > 3 || body.pillars.some(p => !['tech','self','yps'].includes(p))) throw new Error('Select at least one Beyond Why pillar.');
  if (typeof body.is_visible !== 'boolean') throw new Error('Invalid visibility.');
  if (!Number.isInteger(body.display_order) || Number(body.display_order) < 0 || Number(body.display_order) > 9999) throw new Error('Display order must be between 0 and 9999.');
  return { name,title,bio,connection,image_key,image_url,pillars:[...new Set(body.pillars)],is_visible:body.is_visible,display_order:body.display_order };
}
