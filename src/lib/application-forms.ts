export const teamRoles = [
  'Operations & Logistics',
  'Marketing & Social Media',
  'Speaker Hospitality',
  'Technical & AV',
  'Registration & Ushering',
  'Sponsorship & Partnerships',
  'Design & Creative',
  'Other',
] as const;
export const workshopRoles = [
  'Licensee',
  'Co-Organizer',
  'Event Manager',
  'Speaker Curator',
  'Marketing Lead',
  'Technical Director',
  'Volunteer Coordinator',
  'Partnership Manager',
  'Creative Director',
  'Other',
] as const;
export const applicationKinds = ['talk', 'workshop', 'team'] as const;
export type ApplicationKind = (typeof applicationKinds)[number];
export const applicationLabels: Record<ApplicationKind, string> = {
  talk: 'Talk submission',
  workshop: 'Workshop registration',
  team: 'Team application',
};
export const answerLabels: Record<string, string> = {
  name: 'Full name',
  email: 'Email',
  phone: 'Phone',
  title: 'Talk title',
  description: 'Talk description',
  language: 'Language',
  topic: 'Topic',
  tags: 'Tags',
  experience: 'Experience',
  feedback: 'Feedback',
  mentorship: 'Interested in mentorship',
  approval: 'Agreed to TEDx standards',
  event: 'TEDx event',
  role: 'Role',
  year: 'Year organized',
  interests: 'Topics of interest',
  dietary: 'Dietary requirements',
  linkedin: 'LinkedIn profile',
  motivation: 'Motivation',
};
export type WorkshopSettings = { accepting: boolean; workshop_date: string | null; revision: number };
