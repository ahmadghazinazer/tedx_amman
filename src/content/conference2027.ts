/** Local announcement draft. No ticket, intake or operational settings are changed. */
export const CONFERENCE_2027_PILLARS = [
  {
    id: 'yps' as const,
    title: 'BEYOND YPS',
    editorialWord: 'SHAPE',
    question: 'What role will young people play in shaping peace and security?',
    description: 'Youth, Peace & Security is our primary focus: youth leadership, peacebuilding and meaningful participation. Stories of resilience, social cohesion and safer communities put young people at the heart of change.',
  },
  {
    id: 'tech' as const, // Retain the existing storage identifier for compatibility.
    title: 'BEYOND INTELLIGENCE',
    editorialWord: 'BUILD',
    question: 'How do we turn technology into opportunity, not exclusion?',
    description: 'AI, technology and the future. We explore innovation, automation, science, climate solutions and the future of work, with a focus on responsible technology and what people in our region can build today.',
  },
  {
    id: 'self' as const,
    title: 'BEYOND SELF',
    editorialWord: 'BECOME',
    question: 'Who do we become, and what do we owe our communities?',
    description: 'People, identity and community. Through wellbeing, culture, creativity and belonging, we explore how personal resilience and leadership can become shared progress.',
  },
];

export const CONFERENCE_2027_DRAFT = {
  activeEdition: '2027' as const,
  conferenceDate: '2027-07-10T00:00:00+03:00', // Calendar date only; opening time is unannounced.
  conferenceTimezone: 'Asia/Amman',
  dateSurpriseMode: false,
  themeName: 'BEYOND WHY',
  themeTagline: 'The question was only the beginning.',
  themeDetails: 'In 2025, TEDxAmman explored The Power of Why. In 2027, we move from asking questions to imagining what comes next: how we shape peace, build opportunity and grow together.\n\nBEYOND WHY brings three conversations into one conference: BEYOND YPS — Youth, Peace & Security, our primary pillar; BEYOND INTELLIGENCE — AI, technology and the future; and BEYOND SELF — people, identity and community.\n\nPlanned for July 10, 2027, across the Roman Theatre, Odeon Theatre & Hashemite Square in downtown Amman, with 4,000+ expected attendees. The date, venues and proposed programme remain subject to confirmation.',
  venueName: 'Roman Theatre, Odeon Theatre & Hashemite Square, downtown Amman',
  venueUrl: 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
  pillarsJson: CONFERENCE_2027_PILLARS,
};

export const PILLAR_DETAILS = {
  yps: {
    focus: 'Youth, Peace & Security',
    topics: ['Youth leadership and meaningful participation', 'Peacebuilding and safer communities', 'Resilience and social cohesion', 'Partnerships across generations'],
    format: 'Talks by young peacebuilders and community leaders, stories from Jordan and the region, and a proposed youth dialogue. The session format is still being developed.',
    partners: 'UN agencies, development partners, government and civil society',
  },
  tech: {
    focus: 'AI, technology & the future',
    topics: ['Responsible AI and emerging technology', 'Skills, jobs and entrepreneurship', 'Science and climate solutions', 'Turning innovation into practical opportunity'],
    format: 'Talks exploring technology in everyday life, a proposed innovation session and hands-on experiences in the Partner Village.',
    partners: 'Technology companies, telecoms, universities and innovation funds',
  },
  self: {
    focus: 'People, identity & community',
    topics: ['Identity, belonging and culture', 'Mental health and wellbeing', 'Creativity and storytelling', 'Personal resilience and community leadership'],
    format: 'Personal stories, performances and proposed wellbeing and culture experiences in the Partner Village.',
    partners: 'Foundations, consumer brands, banks, health and cultural institutions',
  },
};
