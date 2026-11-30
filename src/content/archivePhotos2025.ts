import heroImage from '../../assets/audience-cq7cgpnr.jpg?optimized';
import stageWide from '../../assets/stage_wide-empswlzj.jpg?optimized';
import drone from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import drone2 from '../../assets/drone_2-inpnhon9.jpg?optimized';
import violin from '../assets/violin_show.jpg?optimized';
import stageSpeaker from '../../assets/stage_speaker-cxovhv26.jpg?optimized';
import stageLight from '../../assets/stage_light-chgc-ovh.jpg?optimized';
import crowd from '../assets/crowd_1.jpg?optimized';
import crowd3 from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import outdoor from '../../assets/outdoor_1-qtqsivu-.jpg?optimized';
import venueNight1 from '../../assets/venue_night_1-c4htbeqd.jpg?optimized';
import venueNight2 from '../../assets/venue_night_2-bjbwthko.jpg?optimized';
import theatre from '../assets/RomanTheater.jpg?optimized';
import nightTheatre from '../assets/romanethaeteratnight.jpg?optimized';
import heroVenue from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import guitarist from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import galaRoom from '../assets/gallery/30.jpg?optimized';
import galaViolin from '../assets/gallery/pic_1.jpg?optimized';
import galaGuests from '../assets/gallery/29.jpg?optimized';
import autostrad from '../assets/slideshow/slide7.jpg?optimized';
import distinguishedGuests from '../assets/moments/2025/distinguished-guests.webp';

type ArchivePhoto = {
  image: string;
  title: string;
  alt: string;
  width?: number;
  height?: number;
  thumbnailPosition?: string;
};

export const aftersPhotos2025 = [
  { image: galaRoom, title: 'The Afters at Signia', alt: 'Guests gathered for the TEDxAmman 2025 gala dinner at Signia by Hilton Amman' },
  { image: galaViolin, title: 'Music at The Afters', alt: 'A violinist performing among guests at The Afters gala dinner' },
  { image: galaGuests, title: 'Conversations over dinner', alt: 'Guests sharing a conversation at the TEDxAmman 2025 gala dinner' },
];
export const archivePhotos2025: ArchivePhoto[] = [
  { image: heroImage, title: 'The theatre, alive', alt: 'TEDxAmman 2025 audience and illuminated Roman Theatre at night' },
  { image: violin, title: 'Music between ideas', alt: 'A violinist performing on the TEDxAmman stage in 2025' },
  { image: stageWide, title: 'A shared perspective', alt: 'The Roman Theatre filled with the TEDxAmman 2025 audience' },
  {
    image: distinguishedGuests, title: 'Distinguished guests',
    alt: 'Guests seated in front-row armchairs at the Roman Theatre during TEDxAmman 2025',
    width: 1066, height: 1600, thumbnailPosition: 'center 85%',
  },
  { image: outdoor, title: 'Beyond the stage', alt: 'Outdoor experiences at TEDxAmman 2025' },
  { image: stageSpeaker, title: 'A moment on stage', alt: 'A speaker addressing the TEDxAmman 2025 audience' },
  { image: drone, title: 'Amman from above', alt: 'Aerial view of the TEDxAmman 2025 conference setting' },
  { image: guitarist, title: 'Live artistry', alt: 'A guitarist performing at TEDxAmman 2025' },
  { image: crowd3, title: 'Our community', alt: 'Members of the TEDxAmman 2025 audience' },
  { image: venueNight1, title: 'After the sun sets', alt: 'The TEDxAmman conference setting illuminated at night' },
  { image: stageLight, title: 'Light and sound', alt: 'Stage lighting during TEDxAmman 2025' },
  { image: crowd, title: 'Together in Amman', alt: 'The crowd at TEDxAmman 2025' },
  { image: drone2, title: 'Ideas meet history', alt: 'A second aerial view of the historic conference setting in Amman' },
  { image: venueNight2, title: 'The evening atmosphere', alt: 'The historic venue at night during TEDxAmman 2025' },
  { image: theatre, title: 'Two thousand years of history', alt: 'The Roman Theatre in downtown Amman' },
  { image: nightTheatre, title: 'Under the stars', alt: 'Roman Theatre at night during the 2025 edition' },
  { image: heroVenue, title: 'Where we gathered', alt: 'The venue for TEDxAmman 2025 in downtown Amman' },
  { image: autostrad, title: 'Autostrad, live', alt: 'Autostrad performing on the illuminated TEDxAmman 2025 stage' },
  ...aftersPhotos2025,
];
