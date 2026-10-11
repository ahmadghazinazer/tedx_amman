import theatreDay from '../assets/moments/2025/theatre-day.webp';
import theatreNight from '../assets/moments/2025/theatre-night.webp';
import violinClose from '../assets/moments/2025/violin-close.webp';
import violinStage from '../assets/moments/2025/violin-stage.webp';
import autostradBassist from '../assets/moments/2025/autostrad-bassist.webp';
import autostradVocals from '../assets/moments/2025/autostrad-vocals.webp';
import audienceSmiles from '../assets/moments/2025/audience-smiles.webp';
import audienceApplause from '../assets/moments/2025/audience-applause.webp';
import communityCelebration from '../assets/moments/2025/community-celebration.webp';
import audienceEnergy from '../assets/moments/2025/audience-energy.webp';
import stageLights from '../assets/moments/2025/stage-lights.webp';
import nightTheatre from '../assets/moments/2025/night-theatre.webp';
import nightPerformance from '../assets/moments/2025/night-performance.webp';
import romanTheatre from '../assets/RomanTheater.jpg?optimized';
import aerialTheatre from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import aerialStage from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import violinAudience from '../../assets/violin_show-cgyyvnyb.jpg?optimized';
import guitarist from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import celebratingGuests from '../assets/crowd_1.jpg?optimized';
import dancingGuests from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import nightPanorama from '../assets/romanethaeteratnight.jpg?optimized';
import illuminatedColumns from '../../assets/venue_night_2-bjbwthko.jpg?optimized';

export interface MomentPhoto {
  src: string;
  alt: string;
  position?: string;
}

// Mix the curated 2025 photographs with the original album, keeping each
// rotation faithful to its caption. Position subjects above the caption fade.
export const MOMENT_IMAGE_SETS: MomentPhoto[][] = [
  [
    { src: theatreDay, alt: 'The Roman Theatre filled with TEDxAmman guests overlooking downtown Amman', position: '50% 48%' },
    { src: aerialTheatre, alt: 'Aerial view of the illuminated Roman Theatre and event square at TEDxAmman' },
    { src: theatreNight, alt: 'The TEDxAmman stage and Roman Theatre audience beneath beams of light', position: '55% 50%' },
    { src: aerialStage, alt: 'TEDxAmman stage surrounded by the historic amphitheatre seating' },
    { src: romanTheatre, alt: 'The Roman Theatre stone seating and architecture in daylight' },
  ],
  [
    { src: violinClose, alt: 'A violinist performing live in front of the TEDxAmman stage', position: '40% 35%' },
    { src: autostradVocals, alt: 'Autostrad vocalist singing and playing guitar at TEDxAmman', position: '55% 30%' },
    { src: violinAudience, alt: 'A violin performance facing the Roman Theatre audience' },
    { src: autostradBassist, alt: 'Autostrad bassist performing with TEDxAmman lights behind him', position: '35% 35%' },
    { src: violinStage, alt: 'The violinist on the red circle in front of the illuminated TEDxAmman stage', position: '60% 40%' },
    { src: guitarist, alt: 'A guitarist performing against the TEDxAmman stage screen' },
  ],
  [
    { src: audienceSmiles, alt: 'Two guests smiling as they watch the TEDxAmman stage', position: '50% 30%' },
    { src: audienceApplause, alt: 'TEDxAmman audience members applauding from the theatre seats', position: '50% 30%' },
    { src: celebratingGuests, alt: 'Guests celebrating together at TEDxAmman' },
    { src: audienceEnergy, alt: 'An enthusiastic TEDxAmman audience reacting to the performance', position: '50% 35%' },
    { src: communityCelebration, alt: 'Friends gathering and celebrating in the TEDxAmman event square', position: '50% 35%' },
    { src: dancingGuests, alt: 'TEDxAmman guests dancing together under stage lights' },
  ],
  [
    { src: stageLights, alt: 'Red and white lights illuminating the TEDxAmman stage at night', position: '50% 60%' },
    { src: nightPanorama, alt: 'The Roman Theatre audience and TEDxAmman stage glowing red after dark', position: '50% 55%' },
    { src: nightTheatre, alt: 'Light beams crossing the night sky above the Roman Theatre', position: '50% 45%' },
    { src: illuminatedColumns, alt: 'Roman Theatre columns illuminated beside the TEDxAmman stage at night', position: '50% 60%' },
    { src: nightPerformance, alt: 'TEDxAmman performance lights sweeping across the Roman Theatre at night', position: '50% 55%' },
  ],
];
