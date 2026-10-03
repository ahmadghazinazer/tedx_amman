const PUBLIC_FIELDS = [
  'id', 'name', 'title', 'badge', 'description', 'edition_year', 'image_url', 'is_revealed',
  'display_order', 'status', 'talk_title', 'talk_description', 'talk_language', 'talk_topic',
  'talk_tags', 'video_url', 'website',
] as const;

export function publicSpeaker(speaker: Record<string, unknown>): Record<string, unknown> {
  if (speaker.is_revealed !== true) {
    // Keep the teaser card's position without transmitting the speaker's identity.
    return {
      id: speaker.id, edition_year: speaker.edition_year, display_order: speaker.display_order,
      status: speaker.status, is_revealed: false, name: 'To Be Revealed', title: '',
      badge: 'Speaker', description: '', image_url: '', talk_title: '', talk_description: '',
      talk_language: '', talk_topic: '', talk_tags: [], video_url: '', website: '',
    };
  }
  return Object.fromEntries(PUBLIC_FIELDS.map(field => [field, speaker[field]]));
}
