import amjad from '../assets/speakers/2027/amjad.webp';
import daniela from '../assets/speakers/2027/daniela.webp';
import mo from '../assets/speakers/2027/mo.webp';
import macklemore from '../assets/speakers/2027/macklemore.webp';
import alaa from '../assets/speakers/2027/alaa.webp';
import rana from '../assets/speakers/2027/rana.webp';
import hatamleh from '../assets/speakers/2027/omar-hatamleh.webp';
import joe from '../assets/speakers/2027/joe.webp';
import farooq from '../assets/speakers/2027/omar-farooq.webp';
import hussam from '../assets/speakers/2027/hussam.webp';
import maan from '../assets/speakers/2027/maan.webp';
import yasar from '../assets/speakers/2027/yasar.webp';
import unfpa from '../assets/speakers/2027/unfpa.webp';
import rawaa from '../assets/speakers/2027/rawaa.webp';
import ronaldo from '../assets/speakers/2027/ronaldo.webp';

export type PotentialPillar = 'tech' | 'self' | 'yps';
export const POTENTIAL_PILLARS: Record<PotentialPillar, string> = { tech: 'Beyond Intelligence', self: 'Beyond Self', yps: 'Beyond YPS' };
export interface PotentialSpeaker {
  id: string;
  name: string;
  title: string;
  image: string;
  pillars: PotentialPillar[];
  bio: string;
  connection: string;
}

// Local preview and bundled portrait registry. Live proposals are managed in
// potential_speakers_2027, separate from the confirmed/announced lineup.
export const POTENTIAL_SPEAKERS_2027: PotentialSpeaker[] = [
  { id: 'amjad', name: 'Amjad Masad', title: 'Founder & CEO, Replit', image: amjad, pillars: ['tech'], bio: 'Jordanian-born founder and CEO of Replit, an AI-powered software creation platform. His work makes software creation more accessible, helping more people turn their ideas into working products.', connection: 'Turning a question about access to coding into tools that help more people build software.' },
  { id: 'daniela', name: 'Daniela Amodei', title: 'Co-founder & President, Anthropic', image: daniela, pillars: ['tech'], bio: 'Co-founder and President of Anthropic, the company behind Claude. She helps lead an organization developing AI with a focus on safety, reliability and broad benefit.', connection: 'Moving from “Can we build it?” to “How should we build it, and who should benefit?”' },
  { id: 'mo', name: 'Mo Gawdat', title: 'Author · Former Chief Business Officer, Google X', image: mo, pillars: ['tech', 'self'], bio: 'Former Chief Business Officer at Google X and author of Scary Smart and Solve for Happy. His work explores AI, happiness and human wellbeing, asking how we can live well as technology advances.', connection: 'Understanding what AI means for humanity while protecting wellbeing, purpose and connection.' },
  { id: 'macklemore', name: 'Macklemore', title: 'Grammy-winning artist & storyteller', image: macklemore, pillars: ['self'], bio: 'Grammy-winning independent hip-hop artist known for socially conscious music. His work explores identity, personal struggle and social issues, connecting artistic expression with public conversation.', connection: 'Using art and a global platform to speak about who we are and what we stand for.' },
  { id: 'alaa', name: 'Alaa Murabit', title: 'Physician, peacebuilder & inclusion advocate', image: alaa, pillars: ['yps'], bio: 'Physician, peacebuilder and founder of Voice of Libyan Women. She advocates for women’s and young people’s inclusion in peace, security and public decision-making.', connection: 'Moving from advocating for inclusion to ensuring people help shape the decisions that affect them.' },
  { id: 'rana', name: 'Dr. Rana Dajani', title: 'Molecular biologist · Founder, We Love Reading', image: rana, pillars: ['self', 'yps'], bio: 'Jordanian molecular biologist and founder of We Love Reading, a community movement that nurtures children’s love of reading. Her work connects scientific curiosity with local leadership and community change.', connection: 'Turning “Why don’t children read for pleasure?” into a global movement led by communities.' },
  { id: 'omar-hatamleh', name: 'Dr. Omar Hatamleh', title: 'AI author · Former Chief AI Officer, NASA Goddard', image: hatamleh, pillars: ['tech'], bio: 'Former Chief AI Officer at NASA’s Goddard Space Flight Center and an author on artificial intelligence. His career connects engineering, space science and innovation with AI’s applications and wider impact.', connection: 'Connecting space science and AI expertise with innovations people and communities can apply.' },
  { id: 'joe', name: 'Joe Hattab', title: 'Travel filmmaker & documentary storyteller', image: joe, pillars: ['self'], bio: 'Jordanian travel filmmaker and content creator known for cinematic documentaries about people, places and cultures. His storytelling brings audiences closer to communities and experiences around the world.', connection: 'Building understanding across cultures and revealing the people behind unfamiliar places.' },
  { id: 'omar-farooq', name: 'Omar Farooq', title: 'Filmmaker & creator of Omar Tries', image: farooq, pillars: ['self', 'yps'], bio: 'Bahraini filmmaker and content creator known for Omar Tries and documentaries exploring professions, cultures and communities. His work uses direct experience to make unfamiliar stories accessible.', connection: 'Turning discovery into awareness, empathy and attention to stories that often go unheard.' },
  { id: 'hussam', name: 'Hussam Hammo', title: 'Founder & CEO, Tamatem Games', image: hussam, pillars: ['tech'], bio: 'Founder and CEO of Tamatem Games, a mobile games publisher serving Arabic-speaking audiences. He built the business around a gap in Arabic gaming content, connecting international games with the region’s language and culture.', connection: 'Turning an overlooked audience into an opportunity for technology, entrepreneurship and regional innovation.' },
  { id: 'yasar', name: 'Dr. Yasar Jarrar', title: 'Managing Partner, Posterity Institute and Secretary General, CSO Network', image: yasar, pillars: ['yps', 'self'], bio: 'A senior strategy advisor focused on public-sector modernisation, technology for development and education. Formerly a partner at Bain & Company and PwC, and founding Executive Dean of the Dubai School of Government.', connection: 'Exploring how better institutions and inclusive leadership create opportunity for people and future generations.' },
  { id: 'rawaa', name: 'Rawaa Al-Jallad', title: 'Technology & AI storyteller', image: rawaa, pillars: ['tech'], bio: 'Technology and AI content creator who simplifies digital tools through storytelling. Her work makes technology easier to understand, helping people explore how it can be useful in everyday life.', connection: 'Turning complex technology into knowledge people can understand, use and create with.' },
  { id: 'ronaldo', name: 'Ronaldo Mouchawar', title: 'Souq.com co-founder · Amazon regional Vice President', image: ronaldo, pillars: ['tech', 'self'], bio: 'Co-founder of Souq.com, acquired by Amazon in 2017, and Vice President at Amazon for the Middle East, Africa and Türkiye. His career connects regional entrepreneurship with technology, building businesses that change how people shop and sell.', connection: 'Turning a gap in the region’s online marketplace into a business connecting local ambition with global opportunity.' },
  { id: 'unfpa', name: 'UNFPA Representative', title: 'Jordan Country Office or Arab States Regional Office', image: unfpa, pillars: ['yps'], bio: 'A proposed UNFPA voice on meaningful youth participation, protection and inclusive peacebuilding, focusing on young women, community resilience and the Youth, Peace and Security agenda.', connection: 'Bringing youth perspectives into decisions that shape safer, more inclusive communities.' },
];

// Keep archived portraits available to the admin dashboard without including
// archived proposals in the local preview lineup.
export const POTENTIAL_PORTRAITS_2027: Record<string, string> = {
  ...Object.fromEntries(POTENTIAL_SPEAKERS_2027.map(speaker => [speaker.id, speaker.image])),
  maan,
};

export const POTENTIAL_SPEAKERS_NOTICE = 'These are potential speakers proposed by TEDxAmman for consideration and outreach. Contact or invitations may be planned or underway; participation is not confirmed. A speaker is confirmed only when explicitly announced as a confirmed TEDxAmman 2027 speaker.';
