import { newPilot, pilotScenes, pilotVariants, pilotView } from '../netlify/shared/role-studio-shift-pilot';
import { voiceClipId } from '../src/lib/role-studio-voice-id';

export interface VoiceClip {
  id: string;
  sourceId: string;
  locale: 'en' | 'ar';
  text: string;
  scene: string;
}

/** Pair each playable script with its original demo key so either recording has an exact transcript. */
export function voiceCatalog(): VoiceClip[] {
  const clips = new Map<string, VoiceClip>();
  for (const variant of pilotVariants.keys()) {
    const state = newPilot('voice-catalog', '', variant, '');
    for (const [index, scene] of pilotScenes.entries()) {
      if (!scene.transcript) continue;
      const { transcript } = pilotView({ ...state, index }).moment;
      const spoken = transcript!;
      for (const locale of ['en', 'ar'] as const) {
        const text = spoken[locale];
        const sourceId = voiceClipId(transcript![locale], locale);
        const id = voiceClipId(text, locale);
        const previous = clips.get(sourceId);
        if (previous && previous.text !== text) throw new Error(`Conflicting lines for demo clip ${sourceId}`);
        if (!previous) clips.set(sourceId, { id, sourceId, locale, text, scene: scene.id });
      }
    }
  }
  const all = [...clips.values()];
  if (new Set(all.map((clip) => clip.id)).size !== all.length) throw new Error('Duplicate spoken clip ID');
  return all;
}
