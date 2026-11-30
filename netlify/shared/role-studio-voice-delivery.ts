import type { SupabaseClient } from '@supabase/supabase-js';
import release from '../../content/role-studio/v2/mimi-release.json';
import type { ShiftView } from '../../src/lib/role-studio-shift';
import { voiceClipId } from '../../src/lib/role-studio-voice-id';

type VoiceClip = { sourceId: string; id: string; text: string };
const recordings: VoiceClip[] = release.clips;
const clips = new Map(recordings.map(clip => [clip.sourceId, clip]));
export const STUDIO_VOICE_BUCKET = 'role-studio-voices';

/** Expose only the recordings for the current scene after validating its invitation. */
export async function withStudioVoice(db: SupabaseClient, view: ShiftView, expiresAt: string): Promise<ShiftView> {
  const transcript = view.moment.transcript;
  if (!transcript) return view;
  const en = clips.get(voiceClipId(transcript.en, 'en'));
  const ar = clips.get(voiceClipId(transcript.ar, 'ar'));
  if (!en || !ar) return view;
  const seconds = Math.min(3600, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));
  if (seconds <= 0) return view;
  const paths = [en, ar].map(clip => release.packId + '/' + clip.id + '.mp3');
  const { data, error } = await db.storage.from(STUDIO_VOICE_BUCKET).createSignedUrls(paths, seconds);
  const signed = new Map(data?.map(item => [item.path, item.signedUrl]));
  const english = signed.get(paths[0]), arabic = signed.get(paths[1]);
  if (error || !english || !arabic) return view;
  return { ...view, moment: { ...view.moment, transcript: { en: en.text, ar: ar.text }, elevenLabsAudio: { en: english, ar: arabic } } };
}
