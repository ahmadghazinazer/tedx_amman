import tareq_sarayji from "../assets/organizers/2027/tareq-sarayji.webp";
import ahmad_al_nazer from "../assets/organizers/2027/ahmad-al-nazer.webp";
import yara_siddig from "../assets/organizers/2027/yara-siddig.webp";
import sanad_shahatit from "../assets/organizers/2027/sanad-shahatit.webp";
import ahmad_jarrar from "../assets/organizers/2027/ahmad-jarrar.webp";
import leen_albzour from "../assets/organizers/2027/leen-albzour.webp";
import ghina_jumah from "../assets/organizers/2027/ghina-jumah.webp";
import faisal_al_masri from "../assets/organizers/2027/faisal-al-masri.webp";
import mira_helewa from "../assets/organizers/2027/mira-helewa.webp";
import qasem_al_ramahi from "../assets/organizers/2027/qasem-al-ramahi.webp";
import ghazl_alhelou from "../assets/organizers/2027/ghazl-alhelou.webp";
import tasneem_naseer_otoum from "../assets/organizers/2027/tasneem-naseer-otoum.webp";
import abedalrahman_jabri from "../assets/organizers/2027/abedalrahman-jabri.webp";
import alice_ahmad_yousef_allawi from "../assets/organizers/2027/alice-ahmad-yousef-allawi.webp";
import aroup_khataybeh from "../assets/organizers/2027/aroup-khataybeh.webp";
import jana_hannoush from "../assets/organizers/2027/jana-hannoush.webp";
import layan_alzumor from "../assets/organizers/2027/layan-alzumor.webp";
import leen_shaheen from "../assets/organizers/2027/leen-shaheen.webp";
import mansour_dirani from "../assets/organizers/2027/mansour-dirani.webp";
import marah_qatouni from "../assets/organizers/2027/marah-qatouni.webp";
import raneem_omar_abdulraheem_yousef from "../assets/organizers/2027/raneem-omar-abdulraheem-yousef.webp";
import rashed_al_habahbeh from "../assets/organizers/2027/rashed-al-habahbeh.webp";
import razan_fawwaz_hussain_alafeef from "../assets/organizers/2027/razan-fawwaz-hussain-alafeef.webp";
import sama_amjad_shadid from "../assets/organizers/2027/sama-amjad-shadid.webp";

// Public display profiles only; invitation tokens and private application data stay server-side.
export type TeamLevel = 'founder' | 'lead' | 'sublead' | 'member';
const nameAliases: Record<string, string> = {
  "yaraalsiddig": "yarasiddig",
  "ghazlalhelou": "ghazalalhelu",
  "qasemalramahi": "qasemramahi",
  "aliceahmadyousefallawi": "aliceallawi",
  "raneemomarabdulraheemyousef": "raneemyousef",
  "razanfawwazhussainalafeef": "razanalafeef",
  "samaamjadshadid": "samashadid",
  "tasneemnaseerotoum": "tasneemotoum"
};
export const teamNameKey = (name: string) => {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return nameAliases[key] || key;
};
// Keep compound family names (Al Masri, Al Helu) while removing middle names.
export const teamDisplayName = (name: string) => {
  const words = name.trim().split(/\s+/);
  const surname = words.slice(1).findIndex(word => /^al[-]?$/i.test(word));
  const family = surname >= 0 ? words.slice(surname + 1) : words.slice(-1);
  return [words[0], ...(words.length > 1 ? family : [])].map(word => word.replace(/(^|[-'])\w/g, letter => letter.toUpperCase())).join(' ');
};

export const publishedTeam2027 = [
  {"id": "ahmad-al-nazer", "name": "Ahmad Al-Nazer", "role": "Managing Director & Founder", "tier": 0, "level": "founder", image: ahmad_al_nazer },
  {"id": "tareq-sarayji", "name": "Tareq Sarayji", "role": "Executive Director & Founder", "tier": 0, "level": "founder", image: tareq_sarayji },
  {"id": "sanad-shahatit", "name": "Sanad Shahatit", "role": "Leader of Operations", "tier": 2, "level": "lead", "department": "Operations", image: sanad_shahatit },
  {"id": "yara-siddig", "name": "Yara Siddig", "role": "Leader of Partnerships & Sponsorships", "tier": 2, "level": "lead", "department": "Partnerships & Sponsorships", image: yara_siddig },
  {"id": "ahmad-jarrar", "name": "Ahmad Jarrar", "role": "Operations Member", "tier": 4, "department": "Operations", "level": "member", image: ahmad_jarrar },
  {"id": "faisal-al-masri", "name": "Faisal Al Masri", "role": "Sub-Lead of Partnerships & Sponsorships", "tier": 3, "level": "sublead", "department": "Partnerships & Sponsorships", image: faisal_al_masri },
  {"id": "ghazl-alhelou", "name": "Ghazal Al Helu", "role": "Sub-Lead of Design", "tier": 3, "department": "Design", "level": "sublead", image: ghazl_alhelou },
  {"id": "ghina-jumah", "name": "Ghina Jumah", "role": "Digital & Social Media Member", "tier": 4, "department": "Digital & Social Media", "level": "member", image: ghina_jumah },
  {"id": "leen-albzour", "name": "Leen Albzour", "role": "Digital & Social Media Member", "tier": 4, "department": "Digital & Social Media", "level": "member", image: leen_albzour },
  {"id": "mira-helewa", "name": "Mira Helewa", "role": "Sub-Lead of Operations", "tier": 3, "level": "sublead", "department": "Operations", image: mira_helewa },
  {"id": "qasem-al-ramahi", "name": "Qasem Ramahi", "role": "Sub-Lead of Partnerships & Sponsorships", "tier": 3, "department": "Partnerships & Sponsorships", "level": "sublead", image: qasem_al_ramahi },
  {"id": "tasneem-naseer-otoum", "name": "Tasneem Otoum", "role": "Creative & Design Member", "tier": 4, "department": "Creative & Design", "level": "member", image: tasneem_naseer_otoum }
];

// Registered positions are displayed as member roles; only named assignments above are leads.
export const onboardedTeam2027 = [
  {"id": "organizer-abedalrahman-jabri", "name": "Abedalrahman Jabri", "role": "Operations & Logistics Member", "tier": 4, "level": "member", "department": "Operations & Logistics", image: abedalrahman_jabri },
  {"id": "organizer-alice-ahmad-yousef-allawi", "name": "Alice Allawi", "role": "Strategy & Planning Member", "tier": 4, "level": "member", "department": "Strategy & Planning", image: alice_ahmad_yousef_allawi },
  {"id": "organizer-aroup-khataybeh", "name": "Aroup Khataybeh", "role": "Speaker Curation Member", "tier": 4, "level": "member", "department": "Speaker Curation", image: aroup_khataybeh },
  {"id": "organizer-jana-hannoush", "name": "Jana Hannoush", "role": "International Relations Member", "tier": 4, "level": "member", "department": "International Relations", image: jana_hannoush },
  {"id": "organizer-layan-alzumor", "name": "Layan Alzumor", "role": "Digital & Social Media Member", "tier": 4, "level": "member", "department": "Digital & Social Media", image: layan_alzumor },
  {"id": "organizer-leen-shaheen", "name": "Leen Shaheen", "role": "Operations & Logistics Member", "tier": 4, "level": "member", "department": "Operations & Logistics", image: leen_shaheen },
  {"id": "organizer-mansour-dirani", "name": "Mansour Dirani", "role": "Partnerships & Sponsorships Member", "tier": 4, "level": "member", "department": "Partnerships & Sponsorships", image: mansour_dirani },
  {"id": "organizer-marah-qatouni", "name": "Marah Qatouni", "role": "Speaker Curation Member", "tier": 4, "level": "member", "department": "Speaker Curation", image: marah_qatouni },
  {"id": "organizer-raneem-omar-abdulraheem-yousef", "name": "Raneem Yousef", "role": "Volunteer Coordination Member", "tier": 4, "level": "member", "department": "Volunteer Coordination", image: raneem_omar_abdulraheem_yousef },
  {"id": "organizer-rashed-al-habahbeh", "name": "Rashed Al Habahbeh", "role": "Partnerships & Sponsorships Member", "tier": 4, "level": "member", "department": "Partnerships & Sponsorships", image: rashed_al_habahbeh },
  {"id": "organizer-razan-fawwaz-hussain-alafeef", "name": "Razan Alafeef", "role": "Operations & Logistics Member", "tier": 4, "level": "member", "department": "Operations & Logistics", image: razan_fawwaz_hussain_alafeef },
  {"id": "organizer-sama-amjad-shadid", "name": "Sama Shadid", "role": "Production & Stage Member", "tier": 4, "level": "member", "department": "Production & Stage", image: sama_amjad_shadid }
];
