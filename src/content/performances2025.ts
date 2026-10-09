import autostradVideo from '../assets/ambient/autostrad.mp4';
import autostradPoster from '../assets/ambient/autostrad-poster.webp';
import violinVideo from '../assets/ambient/violin.mp4';
import violinPoster from '../assets/ambient/violin-poster.webp';
import lightsVideo from '../assets/ambient/lights-and-ideas.mp4';
import lightsPoster from '../assets/ambient/lights-and-ideas-poster.webp';

export const performances2025 = [
  {
    id: 'autostrad', label: 'Live music', title: 'Autostrad',
    video: autostradVideo, poster: autostradPoster,
    description: 'A drone view of Autostrad’s special musical performance at TEDxAmman 2025.',
    text: 'Jordan’s indie band brought its signature mix of rock, reggae, funk and local storytelling to the Roman Theatre.',
  },
  {
    id: 'violin', label: 'Local artistry', title: 'The violin, live',
    video: violinVideo, poster: violinPoster,
    description: 'A drone view of the live violin performance among the Roman Theatre audience at TEDxAmman 2025.',
    text: 'A live violin performance brought an intimate moment of artistry to an evening of ideas and music.',
  },
  {
    id: 'lights-and-ideas', label: 'A night of lights & ideas', title: 'History, illuminated',
    video: lightsVideo, poster: lightsPoster,
    description: 'An aerial view of the illuminated TEDxAmman 2025 stage and Roman Theatre during the evening.',
    text: 'Light and colour transformed the ancient theatre, bringing Amman’s heritage into conversation with contemporary creativity.',
  },
];
