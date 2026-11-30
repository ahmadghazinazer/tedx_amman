import { teamRoles, workshopRoles } from '../../src/lib/application-forms';
import { PublicRequestError, publicEmail, publicText } from './public-request';

function choice(value: unknown, label: string, options: readonly string[]) {
  if (typeof value !== 'string' || !options.includes(value))
    throw new PublicRequestError(`Choose a valid ${label}.`);
  return value;
}

export function validatedApplication(body: Record<string, unknown>) {
  const kind = choice(body.kind, 'application type', ['team', 'workshop', 'talk']);
  if (
    typeof body.requestId !== 'string' ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(body.requestId)
  )
    throw new PublicRequestError('Invalid submission reference.');
  if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers))
    throw new PublicRequestError('Application details are required.');
  const a = body.answers as Record<string, unknown>;
  if (a['bot-field']) throw new PublicRequestError('Unable to accept this application.');
  const text = (key: string, label: string, max: number, required = true) =>
    publicText(a[key], label, max, required);
  const email = publicEmail(a.email);
  const phone = text(kind === 'talk' ? 'mobile' : 'phone', 'Phone', 40, kind !== 'team');
  if (phone && (!/^[+\d()\s.-]{6,40}$/.test(phone) || phone.replace(/\D/g, '').length < 6))
    throw new PublicRequestError('Enter a valid phone number.');
  const name =
    kind === 'team'
      ? [text('firstName', 'First name', 90), text('lastName', 'Last name', 90)].join(' ')
      : text(kind === 'talk' ? 'full_name' : 'fullName', 'Full name', 180);
  let answers: Record<string, unknown> = { name, email, phone };
  if (kind === 'talk') {
    const tags = a['talk_tags[]'] ?? [];
    if (!Array.isArray(tags) || tags.length > 5) throw new PublicRequestError('Choose valid talk tags.');
    if (a.approval !== 'on') throw new PublicRequestError('Please confirm the TEDx standards.');
    answers = {
      ...answers,
      title: text('talk_title', 'Talk title', 300),
      description: text('talk_description', 'Talk description', 5000),
      language: choice(a.talk_language, 'language', ['Arabic', 'English']),
      topic: choice(a.talk_topic, 'topic', ['Technology', 'Science', 'Design', 'Society', 'Other']),
      tags: [
        ...new Set(
          tags.map((tag) => choice(tag, 'tag', ['Innovation', 'Future', 'Art', 'Education', 'Environment'])),
        ),
      ].sort(),
      experience: text('experience', 'Experience', 2000, false),
      feedback: text('feedback', 'Feedback', 2000, false),
      mentorship: Array.isArray(a['future_involvement[]']) && a['future_involvement[]'].includes('Mentorship'),
      approval: true,
    };
  } else if (kind === 'team') {
    const linkedin = text('linkedin', 'LinkedIn URL', 500, false);
    if (linkedin && !/^https?:\/\/[^\s]+$/i.test(linkedin))
      throw new PublicRequestError('Enter a valid profile URL.');
    answers = {
      ...answers,
      role: choice(a.role, 'role', teamRoles),
      linkedin,
      motivation: text('motivation', 'Motivation', 4000),
    };
  } else {
    const year = text('year', 'Year organized', 4);
    if (!/^\d{4}$/.test(year) || +year < 2009 || +year > Math.max(2027, new Date().getUTCFullYear()))
      throw new PublicRequestError('Choose a valid year.');
    answers = {
      ...answers,
      event: text('tedxEvent', 'TEDx event', 180),
      role: choice(a.role, 'role', workshopRoles),
      year,
      interests: text('interests', 'Topics', 1800, false),
      dietary: text('dietaryRestrictions', 'Dietary requirements', 600, false),
    };
  }
  return { requestId: body.requestId, kind, answers, email };
}
