import { performances2025 } from './performances2025';
import stageVideo from '../assets/ambient/speakers-desktop.mp4';
import stagePoster from '../assets/ambient/speakers-desktop-poster.webp';
import venueVideo from '../assets/ambient/venue-desktop.mp4';
import venuePoster from '../assets/ambient/venue-desktop-poster.webp';
import video0 from '../assets/ambient/afters-conversations.mp4';
import poster0 from '../assets/ambient/afters-conversations-poster.jpg';
import video1 from '../assets/ambient/afters-hospitality.mp4';
import poster1 from '../assets/ambient/afters-hospitality-poster.jpg';
import video2 from '../assets/ambient/gathering-arrivals.mp4';
import poster2 from '../assets/ambient/gathering-arrivals-poster.jpg';
import video3 from '../assets/ambient/audience-applause.mp4';
import poster3 from '../assets/ambient/audience-applause-poster.jpg';
import video4 from '../assets/ambient/community-moments.mp4';
import poster4 from '../assets/ambient/community-moments-poster.jpg';
import video5 from '../assets/ambient/welcome-rhythms.mp4';
import poster5 from '../assets/ambient/welcome-rhythms-poster.jpg';

export type EventFilm = { id: string; label: string; title: string; video: string; poster: string; description: string; text: string };

export const newFilms2025: EventFilm[] = [
  { id: "afters-conversations", label: "The Afters", title: "Conversations that continue", video: video0, poster: poster0, description: "Guests sharing dinner and conversation at the TEDxAmman 2025 gala.", text: "A quieter setting. New connections. The conversation carried on over dinner." },
  { id: "afters-hospitality", label: "The Afters", title: "A welcome with character", video: video1, poster: poster1, description: "Traditional hospitality among guests at the TEDxAmman 2025 gala.", text: "Local traditions brought warmth and character to The Afters." },
  { id: "gathering-arrivals", label: "Arrivals", title: "The first hello", video: video2, poster: poster2, description: "Guests arriving and meeting at TEDxAmman 2025.", text: "Every shared idea begins with people coming together." },
  { id: "audience-applause", label: "The audience", title: "The energy in the room", video: video3, poster: poster3, description: "Audience members smiling and applauding in the Roman Theatre.", text: "Applause, smiles and a city sharing the moment." },
  { id: "community-moments", label: "Our community", title: "A moment together", video: video4, poster: poster4, description: "Guests posing together outside the Roman Theatre at TEDxAmman 2025.", text: "Familiar faces and new friendships, captured between the ideas." },
  { id: "welcome-rhythms", label: "In the square", title: "A rhythm of our own", video: video5, poster: poster5, description: "Traditional drummers welcoming guests outside the Roman Theatre.", text: "Music and a warm welcome in the heart of Amman." },
];

export const eventFilms2025: EventFilm[] = [
  { id: "stage", label: "The ideas", title: "A stage for possibility", video: stageVideo, poster: stagePoster, description: "A drone view of a speaker on the TEDxAmman 2025 stage.", text: "One stage. Thousands of perspectives. Ideas meeting history." },
  newFilms2025[0],
  performances2025[0],
  { id: "venue", label: "The setting", title: "Amman, seen differently", video: venueVideo, poster: venuePoster, description: "An aerial view of the Roman Theatre during TEDxAmman 2025.", text: "Two thousand years of history became the setting for a new conversation." },
  performances2025[1], performances2025[2], ...newFilms2025.slice(1),
];
