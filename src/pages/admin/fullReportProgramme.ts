import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import { globalIdeaSearchSpeakers, gridSpeakers } from '../../utils/speakersData';
import { colors, type ReportCanvas } from './fullReportCanvas';

const archive = PARTNER_PRESENTATION_2025.archiveUrl;
const ideaSearch = 'https://www.ted.com/about/conferences/speaking-at-ted/global-idea-search';
const left = 40;
const width = 515;

function caption(r: ReportCanvas, value: string, x: number, y: number, w: number) {
  r.text(value, x, y, w, 8.5, { color: colors.muted, italic: true });
}

function label(r: ReportCanvas, value: string, x: number, y: number, w: number) {
  r.text(value, x, y, w, 8.3, { bold: true, color: colors.red, spacing: 0.8 });
}

function setting(r: ReportCanvas) {
  const edition = PARTNER_PRESENTATION_2025;
  r.page('Conference', edition.theme,
    'On ' + edition.date + ', speakers and hosts gathered in downtown Amman to ask how curiosity shapes the choices people make.');
  r.photo('setting', left, 162, width, 196);
  caption(r, 'The stage and stone seating of the Roman Theatre on the night of TEDxAmman 2025.', left, 365, width);

  r.text('Three spaces in downtown Amman', left, 393, width, 19, { bold: true });
  const venues = [
    ['Roman Theatre', 'Speakers and musicians faced the audience from the main stage.'],
    ['Hashemite Square', 'Guests explored interactive activities and met between sessions.'],
    ['Odeon Theatre', 'The smaller theatre hosted hospitality and networking for invited guests.'],
  ];
  venues.forEach(([name, detail], index) => {
    const x = left + index * 176;
    r.rect(x, 431, 158, 2, [colors.red, colors.teal, colors.gold][index]);
    r.text(name, x, 443, 158, 12.4, { bold: true });
    r.text(detail, x, 466, 155, 10.5);
  });

  r.rule(left, 530, width);
  label(r, 'ROYAL PATRONAGE', left, 549, 247);
  r.text('HRH Princess Sumaya bint El Hassan', left, 570, 251, 16, { bold: true });
  r.text('The Princess addressed the gathering by video. Sami Smeirat, Minister of Digital Economy and Entrepreneurship, opened the conference on her behalf.',
    left, 621, 251, 10.6);
  label(r, 'ONSTAGE HOSTS', 313, 549, 242);
  r.text('Rateel Al-Shehri and Abdullah Al-Baghdadi', 313, 570, 242, 16, { bold: true });
  r.text('Al-Shehri, a Saudi podcaster and youth advocate, co-hosted with Al-Baghdadi, a television presenter and speaking coach.',
    313, 621, 242, 10.6);
  r.rule(left, 696, width);
  r.text('Organising team', left, 708, 114, 10, { bold: true });
  r.text('Ahmad Al-Nazer, Managing Director  ·  Tareq Sarayji, Executive Director', 154, 708, 401, 9.8);
  r.link('Conference archive and opening', archive + '#story', left, 738, 240, 9.3);
}

type ProgrammeSpeaker = {
  name: string;
  videoUrl?: string;
  talk?: { title: string; topic: string; language: string };
};

function talks(r: ReportCanvas, speakers: ProgrammeSpeaker[], y: number, rowHeight: number) {
  const titleX = 219;
  label(r, 'SPEAKER', left, y, 170);
  label(r, 'TALK RECORDING', titleX, y, 247);
  label(r, 'LANGUAGE', 497, y, 58);
  speakers.forEach((speaker, index) => {
    const start = y + 22 + index * rowHeight;
    r.rule(left, start, width);
    r.text(speaker.name, left, start + 9, 171, 10.7, { bold: true });
    const talk = speaker.talk;
    if (!talk) return;
    r.text(talk.language, 497, start + 10, 58, 9.3, { color: colors.muted });
    if (speaker.videoUrl) {
      const url = new URL(speaker.videoUrl);
      url.searchParams.delete('si');
      r.link(talk.title, url.href, titleX, start + 9, 267, 10.1);
    } else {
      r.text(talk.title, titleX, start + 9, 267, 10.1);
    }
    r.text(talk.topic, left, start + 25, 171, 8.1, { color: colors.muted });
  });
}

function mainStage(r: ReportCanvas) {
  r.page('Conference programme', 'The main stage',
    'Six speakers approached the theme through engineering, investment, travel, entrepreneurship and the choices behind creative work.');
  r.photo('mainStage', left, 162, 309, 169);
  r.rect(359, 162, 196, 169, colors.ink);
  r.text('Talk languages', 373, 180, 168, 13.5, { bold: true, color: colors.white });
  const languages = ['English', 'Arabic'];
  const counts = languages.map(language => gridSpeakers.filter(s => s.talk?.language === language).length);
  languages.forEach((language, i) => {
    const y = 212 + i * 43;
    r.text(language, 373, y, 117, 11.5, { color: colors.white });
    r.text(String(counts[i]), 505, y - 2, 34, 14, { bold: true, color: colors.white, align: 'right' });
    r.rect(373, y + 20, 166, 5, '#504D4B');
    r.rect(373, y + 20, 166 * counts[i] / gridSpeakers.length, 5, i ? '#9EC8C2' : '#FFAA85');
  });
  caption(r, 'A talk on the Roman Theatre stage.', left, 340, 309);
  r.text('Main-stage recordings', left, 377, width, 18, { bold: true });
  talks(r, gridSpeakers, 418, 46);
  r.link('Speaker biographies and talks', archive + '#talks', left, 739, 240, 9.3);
}

function regionalStage(r: ReportCanvas) {
  r.page('Conference programme', 'TED Global Idea Search',
    'Amman was one of nine cities in TED’s 2025 search for ideas across six continents. The event archive features eight regional speakers.');
  r.photo('ideaSearch', left, 162, 147, 143, 'top');
  caption(r, 'Nelly Attar, Amman speaker.', left, 312, 157);
  label(r, 'FROM THE AMMAN PROGRAMME', 206, 169, 349);
  r.text('Nelly Attar', 206, 190, 349, 22, { bold: true });
  r.text('The mountaineer described teaching dance classes in Saudi Arabia, building a community for women in sport and carrying those lessons into climbs on Everest and K2.',
    206, 227, 337, 11.5);
  r.link('TED’s Global Idea Search programme', ideaSearch, 206, 296, 335, 9.5);
  r.text('Regional speakers and recordings', left, 355, width, 18, { bold: true });
  talks(r, globalIdeaSearchSpeakers, 394, 39);
  r.link('Explore the Amman edition', archive + '#global-idea-search', left, 743, 230, 9.3);
}

function musicAndGala(r: ReportCanvas) {
  r.page('Conference archive', 'Music and The Afters',
    'The programme extended from the open-air stage to a gala dinner at Signia by Hilton Amman for speakers, VIP guests and partners.');
  r.photo('autostrad', left, 162, 252, 166);
  r.photo('violin', 303, 162, 252, 166);
  r.text('Autostrad', left, 340, 252, 17, { bold: true });
  r.text('The Jordanian band performed its blend of rock, reggae and funk at the Roman Theatre.',
    left, 369, 241, 10.8);
  r.text('Violin at the theatre', 303, 340, 252, 17, { bold: true });
  r.text('A live violin performance brought a solo instrument into the evening’s musical programme.',
    303, 369, 245, 10.8);

  r.rule(left, 439, width);
  r.photo('gala', left, 462, 285, 188);
  label(r, 'THE GALA DINNER', 343, 469, 210);
  r.text('The Afters', 343, 495, 210, 23, { bold: true });
  r.text('Around dinner tables at Signia by Hilton Amman, speakers, guests and partners met in a smaller setting. The archive captures music in the dining room and conversations over the meal.',
    343, 539, 203, 11);
  caption(r, 'Guests seated for The Afters at Signia by Hilton Amman.', left, 658, 285);
  r.rule(left, 702, width);
  r.link('Watch the conference highlights', archive + '#highlights', left, 724, 249, 10);
  r.link('View the gala photographs', archive + '#afters', 303, 724, 247, 10);
}

function eventPartners(r: ReportCanvas) {
  r.page('Conference partners', 'The 2025 partners',
    'TEDxAmman’s partner archive credits nine organisations. Their roles included education, mobility, hospitality, broadcasting and robotics.');
  r.photo('square', left, 162, 300, 167);
  r.rect(350, 162, 205, 167, colors.ink);
  r.text('VIP PREMIUM SPONSOR', 365, 184, 175, 8.1, { bold: true, color: '#FFAB98', spacing: .8 });
  r.text('INGOT\nFinancial Brokers', 365, 218, 173, 22, { bold: true, color: colors.white });
  caption(r, 'Guests at the outdoor entrance to TEDxAmman 2025.', left, 338, 308);

  const groups = [
    { heading: 'Official sponsors', top: 375, rows: [
      ['Princess Sumaya University for Technology (PSUT)', 'Educational partner'],
      ['Mercedes-Benz by T. Gargour & Fils', 'Automotive sponsor'],
      ['Signia by Hilton Amman', 'Hospitality partner'],
      ['Smart by Mercedes-Benz', 'Automotive sponsor'],
      ['Al Mamlaka TV', 'Media partner'],
    ] },
    { heading: 'Supporting sponsors', top: 581, rows: [
      ['Uncle Osaka', 'Coffee & sweets sponsor'],
      ['Jeeny', 'Transportation sponsor'],
      ['Quill', 'Robotics sponsor'],
    ] },
  ];
  for (const group of groups) {
    r.text(group.heading, left, group.top, width, 17, { bold: true });
    group.rows.forEach(([name, role], i) => {
      const y = group.top + 32 + i * 30;
      r.rule(left, y, width);
      r.text(name, left, y + 8, 321, 10.5, { bold: true });
      r.text(role, 373, y + 8, 182, 10, { color: colors.muted });
    });
  }
  r.link('TEDxAmman 2025 partner archive', 'https://tedxamman.org/sponsors#legacy', left, 731, width, 9.5);
}

export function drawProgramme(r: ReportCanvas): void {
  setting(r);
  mainStage(r);
  regionalStage(r);
  musicAndGala(r);
  eventPartners(r);
}
