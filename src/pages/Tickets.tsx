import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FiCalendar, FiMapPin, FiClock, FiCheck, FiPlus, FiMinus, FiMap } from 'react-icons/fi';

// Hero
import venueMobile from '../assets/venue/roman-theatre-flickr-mobile.webp';
import venueDesktop from '../assets/venue/roman-theatre-flickr-1920.webp';
import venueDesktop4k from '../assets/venue/roman-theatre-flickr-3840.webp';
import venueDesktopOriginal from '../assets/venue/roman-theatre-flickr-5472.webp';
import galaRoom from '../assets/gallery/30.jpg?optimized';

// Main Speakers
import imgMotaz from '../../assets/motaz.jpg?optimized';
import imgNoorstars from '../../assets/noorstars.jpg?optimized';
import imgRawaa from '../../assets/rawaa.jpg?optimized';
import imgNoursweid from '../../assets/noursweid.jpg?optimized';
import imgIbnhatuta from '../../assets/ibnhatuta.jpg?optimized';
import imgSaifur from '../../assets/saifur.jpg?optimized';

// Global Speakers
import imgNelly from '../../assets/nallyattar.webp';
import imgReema from '../../assets/TED - Reema Darras.jpeg?optimized';
import imgParis from '../../assets/Paris.webp';
import imgIbrahim from '../../assets/ibrahim.jpg?optimized';
import imgTala from '../../assets/talakurd.webp';
import imgSalah from '../../assets/salah.jpg?optimized';

// Placeholders
import SpeakerPopup from '../components/SpeakerPopup';
import { AmbientVideo } from '../components/AmbientVideo';
import { TicketPolicies } from '../components/TicketPolicies';
import { TicketExperience2027 } from '../components/TicketExperience2027';
import { TicketArchiveFilms } from '../components/TicketArchiveFilms';
import { EVENT_2027 } from '../content/event2027';
import { performances2025 } from '../content/performances2025';
import { disposePaymentWidget, loadPaymentSdk, type UnifiedPayments } from '../utils/load-payment-sdk';
import { seatingZones } from '../config/ticket-seating';
import './Tickets.css';

interface TalkInfo {
  title: string;
  description: string;
  language: string;
  topic: string;
  tags: string[];
}

interface Speaker {
  id: number;
  name: string;
  title: string;
  image: string;
  isGlobal?: boolean;
  description: string;
  website?: string;
  videoUrl?: string;
  talk?: TalkInfo;
}

const mainSpeakers: Speaker[] = [
  {
    id: 1, name: "Moataz Mashal",
    title: "Life and Business Strategist, Entrepreneur, International Speaker, and Best-Selling Author",
    image: imgMotaz, videoUrl: "https://www.youtube.com/watch?v=TNUDbguZfBQ", website: "https://moatazmashal.com/",
    description: "Moataz Mashal is a life and business strategist, entrepreneur, international speaker, and best-selling author. He began his professional journey in corporate banking before rising to executive leadership. For over 12 years, he served as the CEO of Al Barakah Investment Holding Group, overseeing more than 20 companies across 8 sectors and managing a workforce of over 8,000 people. Today, he is the Founder and CEO of Taatheer Investments. Driven by his purpose to be \"the reason\" behind lasting positive change, Moataz has reached millions through his viral social media content and bestselling book \"Sagher Aglak\".",
    talk: { title: "The Why Leading The Whys", description: "Moataz Mashal challenges a common assumption: that procrastination is mainly about delaying tasks. He argues it is often something deeper - delaying life itself. He explores the idea that three inner \"whys\" compete to guide daily decisions and offers a simple, practical tool to help identify which \"Why\" is in control.", language: "English", topic: "Life", tags: ["Consciousness", "Life Development", "Life Hack", "Motivation", "Psychology", "Purpose"] }
  },
  {
    id: 2, name: "Noor Naem (Noor Stars)",
    title: "Content Creator & Entrepreneur | Influential Voice in Digital Media",
    image: imgNoorstars, videoUrl: "https://www.youtube.com/watch?v=85PXPNymwvU", website: "https://www.instagram.com/noorstars",
    description: "Noor Naem, also known as Noor Stars, is an influential Iraqi-American creator and entrepreneur followed by over 30 million people worldwide. She has built a powerful personal brand that combines lifestyle content, entrepreneurship insights, and cultural representation. Noor's journey from content creation to business ownership serves as an inspiration for aspiring creators and entrepreneurs in the digital age.",
    talk: { title: "When Life Stops You: Finding Your Why Again", description: "When Noor Naem, known as Noor Stars, learned her mother had cancer, everything in her life split into two worlds: the strong public image and the private fear of losing the person she loves most. She shares the four stages she moved through, what pain revealed about the people around her, and where she borrowed strength until she could stand again. This talk is a reminder to reconnect with your \"why\" - the fuel that can carry you through the hardest moments.", language: "Arabic", topic: "Life", tags: ["Achievement", "Family", "Health", "Life", "Money", "Personal growth"] }
  },
  {
    id: 3, name: "Rawaa Aljallad",
    title: "Content Creator & Technology Storyteller",
    image: imgRawaa, videoUrl: "https://www.youtube.com/watch?v=nFRAs6u25Vw", website: "https://www.instagram.com/rawaa.aljallad",
    description: "Rawaa Aljallad is a content creator driven by a deep passion for storytelling, video editing, and making technology feel simple and human. She produces content that transforms complex tools and topics into practical, everyday tips anyone can benefit from. Her goal is to help people feel empowered by technology, not overwhelmed by it.",
    talk: { title: "Why Do We Create?", description: "In a world shaped by likes, trends, and algorithms, it is easy to lose sight of what creation is really for. Rawaa Aljallad reflects on how the meaning behind what we make has shifted over time, and shares personal stories that invite us to reconnect with intention and purpose.", language: "Arabic", topic: "Life", tags: ["Achievement", "Art", "Internet", "Motivation", "Purpose"] }
  },
  {
    id: 4, name: "Noor Sweid",
    title: "Entrepreneur, Founder of Global Ventures | Forbes Top 50 Women in Tech | Lecturer at MIT, INSEAD, Stanford & LBS",
    image: imgNoursweid, videoUrl: "https://www.youtube.com/watch?v=sbUxoj4PPm0", website: "https://www.linkedin.com/in/noor-sweid-4b5233",
    description: "Noor is the Founder and Managing Partner of Global Ventures, a leading venture capital firm based in the UAE, investing across the Middle East and Africa. She has been cited by Forbes as one of the \"World's Top 50 Women in Tech\" and listed among \"The Middle East's Top Venture Capitalists.\" She is the author of 'Coming of Age: How Technology and Entrepreneurship are Changing the Face of MENA' and is a judge on Shark Tank Dubai.",
    talk: { title: "Finding Our Way Back to Why", description: "As we grow up, many of us stop asking the question that once came naturally: why. Entrepreneur and venture capital founder Noor Sweid explores how losing that habit can disconnect us from meaning, and how returning to it can bring clarity, strengthen leadership, and reignite purpose in our work and lives.", language: "English", topic: "Life", tags: ["Achievement", "Career", "Investment"] }
  },
  {
    id: 5, name: "Qasem Elhato (Ibn Hattuta)",
    title: "Travel Storyteller & Content Creator",
    image: imgIbnhatuta, videoUrl: "https://www.youtube.com/watch?v=W3p2SPgVCr4", website: "https://ibnhattuta.com",
    description: "Qasem Elhato is a full-time traveler and content creator who has traveled to over 100 countries, amassing an audience of more than 11 million followers. Coming from a middle-class family and starting as a broke student with no background in media, Qasem defied the odds to become one of the top creators in the Middle East, earning a spot on the Forbes 30 Under 30 list.",
    talk: { title: "Does travel spark curiosity?", description: "Many people feel their curiosity fade as life gets busy and predictable. Travel storyteller and content creator Qasem Elhato shares true moments from his journeys that helped him notice when curiosity disappeared - and how he found it again. He offers a simple way to bring that sense of wonder back into everyday life.", language: "Arabic", topic: "Life", tags: ["Curiosity", "Dreams", "History", "Humor", "Ideas", "Travel"] }
  },
  {
    id: 6, name: "Saifur Rahman",
    title: "2023 IEEE President & CEO | Professor and Founding Director, Virginia Tech Advanced Research Institute",
    image: imgSaifur, videoUrl: "https://www.youtube.com/watch?v=okvcLbpXLi8", website: "https://www.linkedin.com/in/saifur-rahman-vt/",
    description: "Professor Saifur Rahman is the founding director of the Advanced Research Institute at Virginia Tech, USA, where he is the Joseph R. Loring professor of electrical and computer engineering. He is a Life Fellow of the IEEE and an IEEE Millennium Medal winner. He was the 2023 IEEE President & CEO and has conducted energy efficiency and AI projects for Duke Energy, the US NSF, the US Department of Defense, and the State of Virginia.",
    talk: { title: "Curiosity and Resilience Can Change Your Life", description: "Growing up in Dhaka shaped the way Saifur Rahman learned to face setbacks, stay curious, and keep building toward bigger goals. Now a professor and former IEEE President, he shares how everyday moments of resilience and curiosity can become the fuel for leadership and meaningful impact.", language: "English", topic: "Life", tags: ["Achievement", "Compassion", "Goal-setting", "Passion", "Positive Thinking"] }
  }
];

const globalSpeakers: Speaker[] = [
  {
    id: 101, name: "Nelly Attar", title: "Extreme Sports Athlete", image: imgNelly, isGlobal: true,
    videoUrl: "https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ", website: "https://www.linkedin.com/in/nellyattar",
    description: "Nelly Attar is a Lebanese-Saudi mountaineer, sports entrepreneur, and former psychologist who has become one of the Arab world's leading voices in sports and women's empowerment. She is the founder of MOVE, Saudi Arabia's first dance studio, and has led a groundbreaking career in mountaineering - climbing over 40 major peaks, including Mount Everest.",
    talk: { title: "How Far Are You Willing to Go?", description: "Before women could train publicly in Saudi Arabia, Nelly Attar taught dance classes and helped build an underground sports community. She shares how taking that risk led to the Kingdom's first dance studio and later pushed her toward Everest and K2 - and what courage can look like when it is shaped by loss and the choice to keep going.", language: "English", topic: "Life", tags: ["Achievement", "Adventure", "Creativity", "Extreme Sports", "Grit", "Women"] }
  },
  {
    id: 102, name: "Reema Darras", title: "Emotional Intelligence & Leadership Expert", image: imgReema, isGlobal: true,
    videoUrl: "https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum", website: "https://reemadarras.com",
    description: "Reema Darras is an Emotional Intelligence enthusiast, keynote speaker, and leadership development expert who inspires people to lead boldly by creating environments where they feel seen, heard, and empowered. With over a decade of experience partnering with leaders in the technology sector, she specializes in human-centered AI transformation.",
    talk: { title: "Redefining Resilience Beyond the Boardroom", description: "What if the strongest people are not the ones celebrated at the top, but those carrying burdens most of us never see? Reema Darras challenges the way we define resilience and success, and shows why real strength is often collective, rooted in compassion, community, and truth.", language: "English", topic: "Global Issues", tags: ["Climate Change", "Conflict", "Empathy", "Leadership", "Mental health", "Social Justice"] }
  },
  {
    id: 103, name: "Paris Norriss", title: "TV Host & Adventurer", image: imgParis, isGlobal: true,
    videoUrl: "https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI", website: "https://www.parisnorriss.com",
    description: "Paris Norriss redefines the limits of human potential through extraordinary feats of exploration and endurance. As creator of 'The Grit Code,' he transforms high-stakes adventure experiences into powerful lessons for organizations seeking to thrive under pressure.",
    talk: { title: "The Grit Code", description: "Adventurer and TV host Paris Norriss recounts his 39-day row across the Pacific Ocean and the moment a cargo ship nearly ended everything. From that experience, he shares the 'Grit Code' - a practical mindset framework to stay steady under pressure, recover fast from setbacks, and keep moving toward meaningful goals.", language: "English", topic: "Social Sciences", tags: ["Adventure", "Grit", "Leadership", "Positive Thinking", "Psychology", "Vision"] }
  },
  {
    id: 104, name: "Ibrahim Aburajab", title: "Entrepreneur | Technology Builder", image: imgIbrahim, isGlobal: true,
    videoUrl: "https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp", website: "https://www.linkedin.com/in/ibrahimaburajab/",
    description: "Ibrahim Aburajab is a dynamic technology leader and entrepreneur who has co-founded and scaled multiple startups across the MENA region, delivering high-impact platforms in cloud, AI/ML, and digital transformation.",
    talk: { title: "Impact Through Technology", description: "After traveling across Jordan, Ibrahim Aburajab saw how many local guides, artisans, cooks, and beekeepers have powerful stories and skills that rarely reach beyond their communities. He shares how human-centered digital platforms can help those voices be heard and create real economic and cultural impact.", language: "English", topic: "Technology", tags: ["Community", "Developing World", "Global issues", "Impact", "Technology", "Women in business"] }
  },
  {
    id: 105, name: "Tala Al Kurd", title: "Psychotherapist, Mental Health Advocate", image: imgTala, isGlobal: true,
    videoUrl: "https://www.youtube.com/watch?v=H0VRzyFQgY8", website: "https://www.linkedin.com/in/tala-al-kurd-68362437",
    description: "Tala Al Kurd holds an MA in Psychotherapy and Counselling and a Postgraduate Diploma in Education. She has over 20 years of experience in the mental health field, working with local and international NGOs as well as in private practice.",
    talk: { title: "Reclaiming Our Mental Health Roots", description: "Many people think of mental health only as a diagnosis, but psychotherapist Tala Al Kurd invites a different view: well-being as a daily way of life. She shows how care and resilience have long been woven into culture through language, music, art, and faith - and how recognizing those roots can help reduce stigma.", language: "English", topic: "Health", tags: ["Choice", "Communication", "Health", "Ideas", "Language", "Mental health"] }
  },
  {
    id: 106, name: "Salah Hamed", title: "CEO of Basha Media Productions", image: imgSalah, isGlobal: true,
    videoUrl: "https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m", website: "https://www.youtube.com/AndroidBasha",
    description: "Salah is a Jordanian tech enthusiast who spent 7 years restructuring marketing strategies for brands all over the Middle East. In 2014, he decided to pursue his real passion in creating quality Arabic content, utilizing his marketing background and love for technology to build one of the largest Arabic tech YouTube channels.",
    talk: { title: "How a 10-Second Ringtone Changed My Life", description: "A 10-second ringtone sparked a curiosity that set Salah Hamed on a completely new path - from marketing to building Arabic tech content full time. He shares how one small moment can start a bigger mission, and why creating accessible tech stories in Arabic can inspire more people to learn, explore, and build.", language: "English", topic: "Technology", tags: ["Positive Thinking", "Productivity", "Social Entrepreneurship", "Technology"] }
  }
];

import { TICKET_TIERS } from '../config/tickets';
import TicketSeatingMap from '../components/TicketSeatingMap';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, is2027Edition, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';

const allSpeakers = [...mainSpeakers, ...globalSpeakers];

type LiveTicket = {name: string; status: string; remaining: number | null; available: boolean};
type Availability = {salesOpen: boolean; cardPaymentsAvailable?: boolean; inventory: LiveTicket[]};
type Attendee = {fullName: string; email: string; phoneNumber: string; age: string; sex: string};
type OrderRequest = {
  checkoutRequestId: string; ticketType: string; attendees: Attendee[]; sendMethod: 'individual' | 'buyer';
  promoCodeId: string | null; paymentMethod: string; cliqAlias: string; deliveryAddress: string | null;
  paymentSessionId: string | null;
};
type SignedConfirmation = {sessionId: string; signedResult: string};
type UnresolvedOrder = {message: string; retry: OrderRequest | null; reference?: string; confirmation?: SignedConfirmation};
const blankAttendee = (): Attendee => ({ fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' });
const roundJod = (amount: number) => Math.round((amount + Number.EPSILON) * 1000) / 1000;
const money = (amount: number) => `${roundJod(amount).toFixed(3)} JOD`;

function bankOutcomeMessage(result: unknown) {
  const reason = result && typeof result === 'object'
    ? ('reason' in result ? result.reason : 'status' in result ? result.status : undefined)
    : undefined;
  switch (reason) {
    case 'COMPLETE_AUTHENTICATION_CANCELED':
    case 'COMPLETE_AUTHENTICATION_FAILED':
      return '3D Secure authentication did not complete. Contact ticket support with your order reference.';
    case 'DECLINED':
    case 'CANCELLED':
    case 'CANCELED':
      return 'Checkout closed without a verified payment result. Keep your order reference and check with ticket support before paying again.';
    default:
      return 'Your reservation is saved. Keep your order reference and check with ticket support before paying again.';
  }
}

// Keep only a non-secret reference for a buyer who reloads during checkout.
const receiptKey = 'tedx-ticket-order-in-progress';
function rememberReference(reference: string | null) {
  try {
    if (reference) sessionStorage.setItem(receiptKey, reference);
    else sessionStorage.removeItem(receiptKey);
  } catch { /* Checkout still works when browser storage is unavailable. */ }
}

export default function Tickets() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const venuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = venuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);
  const venueLabel = venuePublished ? settings.venueName : 'Venue To Be Announced';
  const themeLabel = settings.themeName;
  const [availability, setAvailability] = useState<Availability | null>(null);
  const inventory = availability?.inventory;
  const [inventoryError, setInventoryError] = useState('');
  const [inventoryAttempt, setInventoryAttempt] = useState(0);
  useEffect(() => {
    if (settings.statusTicketSales !== 'OPEN') return;
    const controller = new AbortController();
    setAvailability(null); setInventoryError('');
    fetch('/.netlify/functions/public-ticket-inventory', {signal: controller.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok || typeof data.salesOpen !== 'boolean' || !Array.isArray(data.inventory)) throw new Error(data.error || 'Unable to verify ticket availability.');
        if (!data.inventory.every((item: LiveTicket) => item && typeof item.name === 'string' && typeof item.status === 'string' && typeof item.available === 'boolean'
          && (item.remaining === null || (Number.isSafeInteger(item.remaining) && item.remaining >= 0)))) throw new Error('Ticket availability could not be verified.');
        if (!controller.signal.aborted) setAvailability(data);
      }).catch(error => { if (!controller.signal.aborted) setInventoryError(error instanceof Error ? error.message : 'Unable to verify ticket availability.'); });
    return () => controller.abort();
  }, [settings.statusTicketSales, inventoryAttempt]);
  const ticketTiers = TICKET_TIERS.filter(tier => settings.statusTicketSales !== 'OPEN' || (availability?.salesOpen && inventory?.some(item => item.name === tier.name)))
    .map(tier => {
      const live = inventory?.find(item => item.name === tier.name);
      return {...tier, isSoldOut: tier.isSoldOut || live?.status === 'sold_out' || live?.remaining === 0,
        remaining: live?.remaining ?? null,
        unavailable: settings.statusTicketSales === 'OPEN' && (!availability?.salesOpen || !live?.available || live.status !== 'active')};
    });
  const salesStatus = settings.statusTicketSales;
  const bookable = ticketTiers.filter(ticket => !ticket.isSoldOut && !ticket.unavailable);
  const [viewedTicketName, setViewedTicketName] = useState('');
  const previewTicket = ticketTiers.find(ticket => ticket.name === viewedTicketName)
    ?? (salesStatus === 'OPEN' ? bookable[0] : undefined)
    ?? ticketTiers[0];
  const previewZone = previewTicket ? seatingZones[previewTicket.name] : undefined;
  function ticketStatus(ticket: typeof ticketTiers[number]) {
    if (salesStatus === 'COMING_SOON') return 'Tickets opening soon';
    if (salesStatus === 'SOLD_OUT' || ticket.isSoldOut) return 'Sold out';
    if (salesStatus === 'WAITLIST') return 'Waitlist open';
    if (ticket.unavailable) return 'Unavailable';
    return '';
  }
  const previewStatus = previewTicket ? ticketStatus(previewTicket) : '';
  const signupAvailable = salesStatus === 'COMING_SOON' || salesStatus === 'WAITLIST';
  const bookingMessage = salesStatus === 'COMING_SOON' ? ''
    : salesStatus === 'WAITLIST' ? 'The ticket waitlist is open.'
    : salesStatus === 'SOLD_OUT' ? 'Tickets are sold out.'
    : inventoryError ? 'Live availability is temporarily unavailable.'
    : !availability ? 'Checking live ticket availability…'
    : !availability.salesOpen ? 'Ticket sales are currently closed.'
    : !bookable.length ? 'No ticket classes are currently available.'
    : `Tickets from ${Math.min(...bookable.map(ticket => ticket.price))} JOD per person, before fees.`;
  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);
  const is2027 = is2027Edition(settings);
  const doorsOpen = settings.doorsOpen?.trim() || '3:00 PM';
  const eventEnds = settings.doorsClose?.trim() || '11:45 PM';

  // Checkout Modal State
  const [purchasingTicket, setPurchasingTicket] = useState<typeof ticketTiers[number] | null>(null);
  const checkoutRequestId = useRef('');
  const [previousOrder, setPreviousOrder] = useState(() => {
    try { return sessionStorage.getItem(receiptKey); } catch { return null; }
  });
  const activeAttempt = useRef(0);
  const checkoutBusy = useRef(false);
  const reservationInFlight = useRef(false);
  const bankCompletionStarted = useRef(false);
  const bankWidget = useRef<UnifiedPayments | null>(null);
  const [unresolvedOrder, setUnresolvedOrder] = useState<UnresolvedOrder | null>(null);
  const [receipt, setReceipt] = useState({ orderId: '', emailConfirmed: false });
  const maxQuantity = Math.min(10, purchasingTicket?.remaining ?? 10);
  const cardPaymentsAvailable = availability?.cardPaymentsAvailable === true;
  const checkoutDialog = useRef<HTMLDivElement>(null);
  const termsDialog = useRef<HTMLDialogElement>(null);
  const [quantity, setQuantity] = useState(1);
  const [attendees, setAttendees] = useState<Attendee[]>(() => [blankAttendee()]);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const mapDialogRef = useRef<HTMLDialogElement>(null);
  const mapTrigger = useRef<HTMLButtonElement | null>(null);
  function openSeatingMap(trigger: HTMLButtonElement) {
    mapTrigger.current = trigger;
    setShowMapModal(true);
  }
  useEffect(() => {
    const dialog = showMapModal ? mapDialogRef.current : showTermsModal ? termsDialog.current : null;
    if (!dialog) return;
    const opener = showMapModal ? mapTrigger.current : document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [showMapModal, showTermsModal]);
  useEffect(() => {
    if (!purchasingTicket) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    checkoutDialog.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; opener?.focus(); };
  }, [purchasingTicket]);
  const [sendMethod, setSendMethod] = useState<'individual' | 'buyer'>('individual');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState(false);
  const [purchasePaymentStatus, setPurchasePaymentStatus] = useState<'PENDING' | 'PAID'>('PENDING');

  // Promo Code & Financials State
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ id: string, type: string, value: number, code: string } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);

  // Payment Methods State
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [cliqAlias, setCliqAlias] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  // Payment Gateway State
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [isInitializingPayment, setIsInitializingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const checkoutFeedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (paymentError || purchaseSuccess || unresolvedOrder) checkoutFeedback.current?.focus();
  }, [paymentError, purchaseSuccess, unresolvedOrder]);
  useEffect(() => () => {
    activeAttempt.current++;
    if (!bankCompletionStarted.current) {
      void disposePaymentWidget(bankWidget.current);
      bankWidget.current = null;
    }
  }, []);

  // Service Charge Calculation
  const calculateServiceCharge = (baseCost: number, method: string) => {
    // Cash on Delivery: flat 3.5 JOD delivery fee
    if (method === 'cash_on_delivery') {
      return 3.5;
    }

    // Standard fee: 0.15 JOD fixed + (0.85% of base cost)
    let fee = 0.15 + (baseCost * 0.0085);

    // Extra tiered fee for CliQ
    if (method === 'cliq') {
      let cliqFee = 0;
      if (baseCost <= 5) cliqFee = 0.06;
      else if (baseCost > 5 && baseCost <= 20) cliqFee = 0.09;
      else if (baseCost > 20 && baseCost <= 50) cliqFee = 0.15;
      else if (baseCost > 50 && baseCost <= 100) cliqFee = 0.21;
      else if (baseCost > 100 && baseCost <= 500) cliqFee = 0.30;
      else if (baseCost > 500 && baseCost <= 1000) cliqFee = 0.43;
      else if (baseCost > 1000) cliqFee = 0.43;

      fee += cliqFee;
    }

    return roundJod(fee);
  };

  const carouselRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (!carouselRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
    const maxScroll = scrollWidth - clientWidth;
    if (maxScroll <= 0) return;

    const progress = scrollLeft / maxScroll;
    const totalGroups = Math.ceil(allSpeakers.length / 3);
    const index = Math.min(Math.round(progress * (totalGroups - 1)), totalGroups - 1);
    setActiveSlide(index);
  };

  const handleDotClick = (index: number) => {
    if (!carouselRef.current) return;
    const { scrollWidth, clientWidth } = carouselRef.current;
    if (scrollWidth <= clientWidth) return;

    const totalGroups = Math.ceil(allSpeakers.length / 3);
    const maxScroll = scrollWidth - clientWidth;
    const targetScroll = (index / (totalGroups - 1)) * maxScroll;

    carouselRef.current.scrollTo({
      left: targetScroll,
      behavior: 'smooth'
    });
    setActiveSlide(index);
  };

  const changeQuantity = (next: number) => {
    if (next < 1 || next > maxQuantity) return;
    setQuantity(next);
    setAttendees(current => Array.from({length: next}, (_, index) => current[index] ?? blankAttendee()));
  };

  const updateAttendee = (index: number, field: keyof Attendee, value: string) => {
    setAttendees(current => current.map((attendee, i) => i === index ? {...attendee, [field]: value} : attendee));
  };

  const validatePromoCode = async () => {
    if (!promoCodeInput.trim()) return;
    const attempt = activeAttempt.current;
    setIsValidatingPromo(true);
    setPromoError('');
    try {
      const response = await fetch('/.netlify/functions/validate-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoCodeInput, ticketType: purchasingTicket?.name || '', buyerEmail: attendees[0]?.email || '' })
      });

      const data = await response.json();
      if (activeAttempt.current !== attempt) return;

      if (!response.ok) {
        setPromoError(data.error || 'Invalid promo code.');
        setAppliedPromo(null);
      } else {
        setAppliedPromo({
          id: data.id,
          type: data.discount_type,
          value: data.discount_value,
          code: data.code
        });
      }
    } catch {
      if (activeAttempt.current === attempt) setPromoError('Error validating code.');
    } finally {
      if (activeAttempt.current === attempt) setIsValidatingPromo(false);
    }
  };

  const handlePurchaseSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!agreedToTerms || checkoutBusy.current || !purchasingTicket || unresolvedOrder || purchaseSuccess) return;
    if (salesStatus !== 'OPEN' || !availability?.salesOpen) {
      setPaymentError('Ticket sales have closed. Your order has not been submitted.');
      return;
    }
    const gateway = paymentMethod === 'credit_card';
    if (gateway && !cardPaymentsAvailable) return;
    checkoutBusy.current = true;
    setPaymentError(null);
    const order: OrderRequest = {
      checkoutRequestId: checkoutRequestId.current, ticketType: purchasingTicket.name, attendees,
      sendMethod: quantity > 1 ? sendMethod : 'individual', promoCodeId: appliedPromo?.id || null,
      paymentMethod, cliqAlias: paymentMethod === 'cliq' ? cliqAlias.trim() : '',
      deliveryAddress: paymentMethod === 'cash_on_delivery' ? deliveryAddress.trim() : null,
      paymentSessionId: null,
    };
    if (gateway) await initializeBankAlEtihad(order);
    else await finalizePurchase(order);
  };

  const initializeBankAlEtihad = async (order: OrderRequest) => {
    const attempt = ++activeAttempt.current;
    let completingPayment = false;
    let reference: string | undefined;
    let widget: UnifiedPayments | null = null;
    setIsInitializingPayment(true);
    setShowPaymentForm(true);
    try {
      const response = await fetch('/.netlify/functions/create-payment-session', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ticketType: order.ticketType, quantity: order.attendees.length, paymentMethod: order.paymentMethod,
          promoCodeId: order.promoCodeId, buyerEmail: order.attendees[0].email}),
      });
      const data = await response.json();
      if (activeAttempt.current !== attempt) return;
      if (!response.ok) throw new Error(data.error || 'The payment session could not be opened.');
      if (data.pricing?.currency !== 'JOD' || data.pricing.totalCost !== netTotalDisplay) {
        setPaymentError('The bank quote has changed. Close checkout and refresh the page to review the latest total.');
        return;
      }
      reference = data.sessionId;
      const Accept = await loadPaymentSdk(data.clientLibrary, data.clientLibraryIntegrity);
      if (activeAttempt.current !== attempt) return;
      const accept = await Accept(data.token);
      widget = await accept.unifiedPayments();
      if (activeAttempt.current !== attempt) {
        void disposePaymentWidget(widget);
        return;
      }
      bankWidget.current = widget;
      setIsInitializingPayment(false);
      const transientToken = await widget.show({containers: {paymentSelection: '#baelab-payment-form'}});
      if (activeAttempt.current !== attempt) return;
      reservationInFlight.current = true;
      const reservation = await finalizePurchase({...order, paymentSessionId: data.sessionId}, false, true);
      if (!reservation || activeAttempt.current !== attempt) return;
      reference = reservation.orderId;
      if (bankCompletionStarted.current || reservation.replayed !== false) {
        setUnresolvedOrder({message: 'Your order is already on record. Give ticket support the order reference to check its payment status before paying again.', reference, retry: null});
        return;
      }
      bankCompletionStarted.current = true;
      completingPayment = true;
      const result = await widget.complete(transientToken);
      if (typeof result === 'string' && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(result)) {
        await confirmBankPayment({ sessionId: data.sessionId, signedResult: result }, reservation.orderId, attempt);
      } else if (activeAttempt.current === attempt) {
        setUnresolvedOrder({ message: bankOutcomeMessage(result), reference, retry: null });
      }
    } catch (error) {
      if (activeAttempt.current !== attempt) return;
      if (completingPayment) {
        setUnresolvedOrder({message: bankOutcomeMessage(error), reference, retry: null});
      } else {
        setPaymentError('The bank checkout could not open or was closed. Check your connection or choose another payment method.');
      }
    } finally {
      if (widget && bankWidget.current === widget) {
        void disposePaymentWidget(widget);
        bankWidget.current = null;
      }
      if (activeAttempt.current === attempt) {
        reservationInFlight.current = false;
        checkoutBusy.current = false;
        setIsInitializingPayment(false);
        setShowPaymentForm(false);
        setIsSubmitting(false);
      }
    }
  };

  const confirmBankPayment = async (confirmation: SignedConfirmation, reference: string, attempt: number) => {
    checkoutBusy.current = true;
    setIsSubmitting(true);
    try {
      const body = JSON.stringify(confirmation);
      // Fetch keepalive and the confirmation endpoint both limit the body to 64 KiB.
      if (new Blob([body]).size > 65_536) {
        if (activeAttempt.current === attempt) {
          setUnresolvedOrder({message: bankOutcomeMessage(null), reference, retry: null});
        }
        return;
      }
      const response = await fetch('/.netlify/functions/confirm-payment-result', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true,
      });
      if (activeAttempt.current !== attempt) return;
      if (response.status === 429 || response.status >= 500) throw new Error('Confirmation temporarily unavailable');
      if (response.ok) {
        const { paymentStatus } = await response.json();
        if (activeAttempt.current !== attempt) return;
        if (paymentStatus === 'PAID' || paymentStatus === 'PENDING') {
          setPurchasePaymentStatus(paymentStatus);
          setUnresolvedOrder(null);
          setPurchaseSuccess(true);
          return;
        }
        if (paymentStatus === 'DECLINED') {
          setUnresolvedOrder({ message: 'The bank declined this payment. Contact ticket support with your order reference if you need help.', reference, retry: null });
          return;
        }
      }
      setUnresolvedOrder({ message: bankOutcomeMessage(null), reference, retry: null });
    } catch {
      if (activeAttempt.current === attempt) {
        setUnresolvedOrder({ message: 'Your reservation is saved. Check the bank confirmation again using the same payment.', reference, retry: null, confirmation });
      }
    } finally {
      if (activeAttempt.current === attempt) {
        checkoutBusy.current = false;
        setIsSubmitting(false);
      }
    }
  };

  const finalizePurchase = async (order: OrderRequest, retrying = false, forBankCompletion = false) => {
    setIsSubmitting(true);
    checkoutBusy.current = true;
    rememberReference(order.checkoutRequestId);
    try {
      const response = await fetch('/.netlify/functions/purchase-ticket', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(order),
      });
      const result = await response.json();
      if (!response.ok && response.status >= 400 && response.status < 500 && !retrying) {
        rememberReference(null);
        setPaymentError(result.error || 'Review your booking details and try again.');
        return;
      }
      if (!response.ok || result.success !== true || typeof result.orderId !== 'string' || !result.orderId) {
        throw new Error('Unconfirmed order');
      }
      rememberReference(result.orderId);
      setReceipt({orderId: result.orderId, emailConfirmed: result.confirmationEmailStatus === 'sent'});
      setPurchasePaymentStatus(result.paymentStatus === 'PAID' ? 'PAID' : 'PENDING');
      setUnresolvedOrder(null);
      if (forBankCompletion) return {orderId: result.orderId as string, replayed: result.replayed};
      if (order.paymentSessionId) {
        setUnresolvedOrder({message: 'Your order is saved. Give ticket support this order reference to check the payment status before paying again.', reference: result.orderId, retry: null});
      } else {
        setPurchaseSuccess(true);
      }
    } catch {
      setUnresolvedOrder({
        message: order.paymentSessionId
          ? 'We could not confirm your reservation. Check the same order again before starting another payment.'
          : 'We could not confirm whether your order was saved. Check the same order again to retrieve its reference.',
        reference: order.checkoutRequestId, retry: order,
      });
    } finally {
      if (!forBankCompletion) {
        checkoutBusy.current = false;
        setIsSubmitting(false);
        setShowPaymentForm(false);
      }
    }
  };

  const cancelGateway = () => {
    if (reservationInFlight.current || bankCompletionStarted.current) return;
    activeAttempt.current++;
    void disposePaymentWidget(bankWidget.current);
    bankWidget.current = null;
    checkoutBusy.current = false;
    setIsInitializingPayment(false);
    setShowPaymentForm(false);
  };

  const resetModal = () => {
    if (checkoutBusy.current) return;
    activeAttempt.current++;
    if (unresolvedOrder) {
      setPreviousOrder(unresolvedOrder.reference ?? checkoutRequestId.current);
    } else if (purchaseSuccess && bankCompletionStarted.current && purchasePaymentStatus === 'PENDING') {
      setPreviousOrder(receipt.orderId);
    } else {
      rememberReference(null);
    }
    bankCompletionStarted.current = false;
    setPurchasingTicket(null);
    setPurchaseSuccess(false);
    setUnresolvedOrder(null);
    setReceipt({orderId: '', emailConfirmed: false});
    setPurchasePaymentStatus('PENDING');
    setQuantity(1);
    setAttendees([blankAttendee()]);
    setAgreedToTerms(false);
    setShowTermsModal(false);
    setPromoCodeInput('');
    setAppliedPromo(null);
    setPromoError('');
    setIsValidatingPromo(false);
    setSendMethod('individual');
    setPaymentError(null);
    setCliqAlias('');
    setDeliveryAddress('');
  };

  const handleCheckoutKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // The bank controls focus inside its hosted payment and authentication frames.
    if (showPaymentForm || showTermsModal || showMapModal) return;
    if (event.key === 'Escape') { event.preventDefault(); resetModal(); return; }
    if (event.key !== 'Tab') return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]'
    )).filter(element => element.getClientRects().length > 0);
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === checkoutDialog.current || document.activeElement === checkoutFeedback.current)) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  };

  // Calculate net total for display in modal
  let netTotalDisplay = 0;
  if (purchasingTicket) {
    const baseCostDisplay = purchasingTicket.price * quantity;
    let discountDisplay = 0;
    if (appliedPromo) {
      if (appliedPromo.type === 'percentage') discountDisplay = baseCostDisplay * (appliedPromo.value / 100);
      else discountDisplay = appliedPromo.value;
      if (discountDisplay > baseCostDisplay) discountDisplay = baseCostDisplay;
    }
    const serviceChargeDisplay = calculateServiceCharge(baseCostDisplay, paymentMethod);
    netTotalDisplay = roundJod(Math.max(0, baseCostDisplay - roundJod(discountDisplay) + serviceChargeDisplay));
  }

  return (
    <>
      <SEO title={`Get Tickets - TEDxAmman ${conferenceYear}`} description={`Explore TEDxAmman ${conferenceYear} ticket options, booking availability, seating and entry information in Amman.`} />
      <div className="tickets-page min-h-screen font-sans text-gray-100 overflow-x-hidden">

        <section className="tickets-hero" aria-labelledby="tickets-heading">
          <div className="tickets-hero__image">
            <picture>
              <source media="(min-width: 768px)" srcSet={`${venueDesktop} 1920w, ${venueDesktop4k} 3840w, ${venueDesktopOriginal} 5472w`} sizes="100vw" />
              <img src={venueMobile} alt="The TEDxAmman stage and audience at the Roman Theatre in downtown Amman" fetchPriority="high" decoding="async" width={1280} height={1707} />
            </picture>
          </div>
          <div className="tickets-shell tickets-hero__content">
            <p className="tickets-eyebrow tickets-hero__edition">TEDxAmman {conferenceYear}{themeLabel && <span>{themeLabel}</span>}</p>
            <h1 id="tickets-heading">{salesStatus === 'COMING_SOON'
              ? <>Tickets will be <br /><span>available soon.</span></>
              : <>Be in the room.<br /><span>{is2027 ? 'Go beyond.' : 'Share the moment.'}</span></>}</h1>
            {bookingMessage && <p className="tickets-hero__intro" aria-live="polite">{bookingMessage}</p>}
            <div className="tickets-hero__actions">
              <a href={signupAvailable ? '/about#waitlist' : '#ticket-packages'} className="tickets-hero__primary">{signupAvailable ? (salesStatus === 'WAITLIST' ? 'Join the waitlist' : 'Get ticket updates') : salesStatus === 'OPEN' && availability?.salesOpen && bookable.length ? 'Choose tickets' : 'View ticket options'}<span aria-hidden="true">{signupAvailable ? '↗' : '↓'}</span></a>
              <a href={signupAvailable ? '#ticket-packages' : isRomanTheatre ? '#ticket-seating-plan' : '#ticket-venue'} className="tickets-text-link">{signupAvailable ? 'Explore seating' : 'View seating'}<span aria-hidden="true">↓</span></a>
            </div>
            <div className="tickets-hero__details">
              <div><span className="tickets-detail-label"><FiCalendar aria-hidden="true" />Conference date</span><p>{conferenceDateLabel}</p></div>
              {is2027 ? <div><span className="tickets-detail-label"><FiClock aria-hidden="true" />Hours · Amman time</span><a href="#ticket-day"><span className="tickets-hour">{doorsOpen}</span> – <span className="tickets-hour">{eventEnds}</span><span aria-hidden="true">↓</span></a></div>
                : <div><span className="tickets-detail-label"><FiClock aria-hidden="true" />Programme</span><a href="/schedule">View the schedule<span aria-hidden="true">↗</span></a></div>}
              <div><span className="tickets-detail-label"><FiMapPin aria-hidden="true" />Venue</span><a href="#ticket-venue">{venueLabel}<span aria-hidden="true">↓</span></a></div>
            </div>
          </div>
        </section>

        {/* ─── Ticket Packages ─── */}
        <section className="tickets-packages" id="ticket-packages" aria-labelledby="ticket-options-title">
          <div className="tickets-shell">
            <div className="tickets-section-heading">
              <div><p className="tickets-eyebrow">Tickets &amp; seating</p><h2 id="ticket-options-title">{salesStatus === 'COMING_SOON' ? 'Preview the ' : 'Choose your '}<span>{salesStatus === 'COMING_SOON' ? 'seating.' : 'section.'}</span></h2></div>
              <p>{salesStatus === 'COMING_SOON' ? 'Compare seats, prices and what each class includes. Prices are per person in Jordanian dinars, before booking fees.'
                : salesStatus === 'WAITLIST' ? 'Explore the seating categories and join the waitlist for booking updates.'
                : salesStatus === 'SOLD_OUT' ? 'All tickets for this edition have sold out.'
                : 'Choose a seating category. Prices are per person in Jordanian dinars. You can review the fees for each payment method before placing your order.'}</p>
            </div>
            {previousOrder && <div className="tickets-availability mb-5" role="status">
              <div><h3 className="font-semibold text-white">You have a recent checkout</h3>
                <p className="mt-1 max-w-xl break-words text-sm text-zinc-300">Check your email or contact ticket support with reference <strong>{previousOrder}</strong> before starting another order.</p>
              </div>
              <div className="flex flex-wrap items-center gap-4"><a href="/contact" className="tickets-text-link">Contact ticket support</a>
                <button type="button" className="tickets-text-link" onClick={() => { rememberReference(null); setPreviousOrder(null); }}>Start a different order</button>
              </div>
            </div>}
            {salesStatus === 'OPEN' && (inventoryError || !availability || !ticketTiers.length) &&
              <div className="tickets-availability" role={inventoryError ? 'alert' : 'status'}>
                <span>{inventoryError ? 'We could not verify ticket availability.' : bookingMessage}</span>
                {(inventoryError || availability) && <button type="button" className="tickets-text-link" onClick={() => setInventoryAttempt(value => value + 1)}>Retry availability</button>}
              </div>}
            <div className={isRomanTheatre ? 'ticket-comparison' : 'ticket-comparison ticket-comparison--classes'} data-edition={is2027 ? '2027' : undefined}>
              {previewTicket && <div className="ticket-comparison__options">
                <fieldset className="ticket-comparison__list">
                  <legend>Ticket classes</legend>
                  {ticketTiers.map(ticket => <label className="ticket-class-choice" key={ticket.name} data-map-class={isRomanTheatre ? ticket.name : undefined}>
                    <input type="radio" name="viewed-ticket-class" value={ticket.name} checked={previewTicket.name === ticket.name} onChange={() => setViewedTicketName(ticket.name)} />
                    <span className="ticket-class-choice__indicator" aria-hidden="true" />
                    <span className="ticket-class-choice__name">{ticket.name}{salesStatus === 'OPEN' && ticketStatus(ticket) && <span className="ticket-class-choice__state">{ticketStatus(ticket)}</span>}</span>
                    <span className="ticket-class-choice__price">{ticket.priceStr}</span>
                  </label>)}
                </fieldset>
                <label className="ticket-comparison__select">Ticket class
                  <select value={previewTicket.name} onChange={event => setViewedTicketName(event.target.value)}>
                    {ticketTiers.map(ticket => <option value={ticket.name} key={ticket.name}>{ticket.name} · {ticket.priceStr}{salesStatus === 'OPEN' && ticketStatus(ticket) ? ` · ${ticketStatus(ticket)}` : ''}</option>)}
                  </select>
                </label>
                <article className="ticket-option-details" data-map-class={isRomanTheatre ? previewTicket.name : undefined} aria-live="polite" aria-atomic="true" aria-labelledby="ticket-class-title">
                  <div key={previewTicket.name} className="ticket-option-details__summary">
                    <h3 id="ticket-class-title">{previewTicket.name}</h3>
                    <p>{is2027 ? previewTicket.description2027 : previewTicket.description}</p>
                    {is2027 && <a className="tickets-text-link" href={previewTicket.includesDinner ? '#ticket-afters' : '#ticket-experience'}>
                      {previewTicket.includesDinner ? 'Explore The Afters' : 'Explore the included experiences'} <span aria-hidden="true">↓</span>
                    </a>}
                  </div>
                  <div className="ticket-option-details__booking">
                    <span className="ticket-option-details__price"><b>{previewTicket.priceStr}</b> per person</span>
                    {previewStatus ? <span className="ticket-option-details__status">{previewStatus}</span> :
                      salesStatus === 'OPEN' && <button type="button" disabled={Boolean(previousOrder)} aria-label={`Choose ${previewTicket.name}`} onClick={() => {
                        checkoutRequestId.current = crypto.randomUUID();
                        setPaymentMethod(cardPaymentsAvailable ? 'credit_card' : 'cliq');
                        setPurchasingTicket(previewTicket);
                      }}>Choose tickets <span aria-hidden="true">↗</span></button>}
                  </div>
                </article>
              </div>}
              {isRomanTheatre && <div id="ticket-seating-plan" className="ticket-comparison__plan">
                <TicketSeatingMap ticketName={previewTicket?.name} zone={previewZone} preliminary={is2027} onExpand={openSeatingMap} />
              </div>}
            </div>
          </div>
        </section>

        {is2027 && <TicketExperience2027 doorsOpen={doorsOpen} eventEnds={eventEnds} />}

        <section id={is2027 ? 'ticket-afters' : undefined} className={is2027 ? 'tickets-networking tickets-networking--2027' : 'tickets-networking'}>
          <div className="tickets-shell tickets-networking__inner">
            {is2027 ? <>
              <figure className="tickets-networking__photo">
                <img src={galaRoom} width={1200} height={800} loading="lazy" decoding="async" alt="Guests gathered for dinner at the TEDxAmman 2025 gala" />
                <figcaption>The Afters · TEDxAmman 2025</figcaption>
              </figure>
              <div className="tickets-networking__copy">
                <p className="tickets-eyebrow">Exclusive to Networking Class + Luxury Dinner</p>
                <h2>The Afters</h2>
                <p className="tickets-networking__date">{EVENT_2027.aftersDateTime}</p>
                <p>{EVENT_2027.aftersDescription}</p>
                <a href="#ticket-packages" className="tickets-text-link">Compare ticket options<span aria-hidden="true">↑</span></a>
              </div>
            </> : <>
              <div><p className="tickets-eyebrow">The networking experience</p><h2>Beyond the stage.</h2></div>
              <div><p>A separate networking dinner at <strong>Signia by Hilton Amman</strong> for Networking Class ticket holders.</p><a href="#ticket-packages" className="tickets-text-link">Compare ticket options<span aria-hidden="true">↑</span></a></div>
            </>}
          </div>
        </section>

        {is2027 && <TicketArchiveFilms />}

        <section id="ticket-venue" className="tickets-venue">
          <div className="tickets-shell">
            <div className="tickets-section-heading">
              <div><p className="tickets-eyebrow">The setting</p><h2>{isRomanTheatre ? <>A seat in <span>history.</span></> : venueLabel}</h2></div>
              <p>{isRomanTheatre ? `The Roman Theatre, in the heart of downtown Amman. ${is2027 ? '2027 seating zones and entry details will be published with the ticket release.' : 'Explore the seating layout and plan your arrival.'}` : 'Arrival, accessibility and seating information will be shared here as details are announced.'}</p>
            </div>
            {isRomanTheatre ? <div className="tickets-location">
                <div className="tickets-location__heading"><FiMapPin aria-hidden="true" /><div><h3>Downtown Amman, Jordan</h3><p lang="ar" dir="rtl">المسرح الروماني، وسط البلد، عمّان</p></div></div>
                <iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1690.5865797976287!2d35.938533767848526!3d31.95223450750081!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x151ca07139c70a21%3A0xc5b2f8903093b109!2sRoman%20Theater!5e1!3m2!1sen!2sjo!4v1745550350991!5m2!1sen!2sjo" title="Roman Theatre location" loading="lazy" referrerPolicy="strict-origin" allowFullScreen />
                <div className="tickets-location__links"><a href="https://maps.google.com/?q=Roman+Theatre+Amman" target="_blank" rel="noopener noreferrer" className="tickets-text-link">Open in Google Maps<span aria-hidden="true">↗</span></a><a href="/location#directions" className="tickets-text-link">Plan your visit<span aria-hidden="true">↗</span></a></div>
            </div> : venuePublished && settings.venueUrl ? <a href={settings.venueUrl} target="_blank" rel="noopener noreferrer" className="tickets-text-link">Explore the location<span aria-hidden="true">↗</span></a> : <a href="/about#waitlist" className="tickets-text-link">Receive the latest announcements<span aria-hidden="true">↗</span></a>}
          </div>
        </section>

        {!is2027 && <>
        {/* ─── Experience Details ─── */}
        <section className="py-24 bg-gradient-to-br from-[#0a0a0a] via-[#1a0404] to-[#0a0a0a] relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" />
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

              {/* Box 1 */}
              <div className="bg-gradient-to-br from-ted-red/10 to-ted-red/5 border border-ted-red/25 rounded-[1.5rem] p-8 relative overflow-hidden">
                <h3 className="text-xl font-bold mb-6 text-white border-b border-ted-red/30 pb-4">What your ticket includes</h3>
                <p className="text-xs text-gray-400 uppercase tracking-widest mb-4">Curated for a full-day experience</p>
                <ul className="space-y-3.5 text-sm">
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🏟️ {isRomanTheatre ? 'Roman Theatre seating' : 'Assigned conference seating'}</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🍽️ All-inclusive food & beverages</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🧆 Special Jordanian traditional food</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🍰 Special sweets & desserts</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎤 9 TEDxAmman talks</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🌍 10 TEDx Global Idea Search speakers</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎸 A special musical band</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎧 Special DJ</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎭 2 live performances</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎨 Local art engagement</span></li>
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎁 TEDxAmman & Partners giveaways</span></li>
                </ul>
              </div>

              {/* Box 2 */}
              <div className="bg-white/[0.05] backdrop-blur-sm border border-white/10 rounded-[1.5rem] p-8 flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-bold mb-6 text-white border-b border-white/10 pb-4">What you'll experience</h3>
                  <ul className="space-y-4 text-sm">
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• All official TEDxAmman talks live</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• TED-curated session led by the TED Global team (regional first)</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Immersive F&B experiences and creative activations</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• A live band performance</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Special DJ performance from daytime into the night</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Lighting, stage design, and an immersive conference atmosphere</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Participation certificate for attendees</span></li>
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Special TEDxAmman entertainment, memorable giveaways, and interactive activities</span></li>
                  </ul>
                </div>
              </div>

              {/* Box 3 */}
              <div className="flex flex-col gap-8">
                <div className="bg-white/[0.03] border border-white/10 rounded-[1.5rem] p-8">
                  <h3 className="text-xl font-bold mb-4 text-white border-b border-white/10 pb-4">The day at a glance</h3>
                  <ul className="space-y-3.5 text-sm">
                    <li className="flex gap-3 leading-relaxed"><FiClock className="text-ted-red shrink-0 mt-0.5" /> <span className="text-gray-300">Gates & experiences open from noon</span></li>
                    <li className="flex gap-3 leading-relaxed"><FiClock className="text-ted-red shrink-0 mt-0.5" /> <span className="text-gray-300">Afternoon sessions & speaker talks</span></li>
                    <li className="flex gap-3 leading-relaxed"><FiClock className="text-ted-red shrink-0 mt-0.5" /> <span className="text-gray-300">Sunset interlude & live sets</span></li>
                    <li className="flex gap-3 leading-relaxed"><FiClock className="text-ted-red shrink-0 mt-0.5" /> <span className="text-gray-300">Evening talks under the stars</span></li>
                    <li className="flex gap-3 leading-relaxed"><FiClock className="text-ted-red shrink-0 mt-0.5" /> <span className="text-gray-300">TEDxAmman grand finale</span></li>
                  </ul>
                </div>

                <div className="bg-white/[0.03] border border-white/10 rounded-[1.5rem] p-8 flex-grow">
                  <h3 className="text-xl font-bold mb-4 text-white">Who comes to TEDxAmman?</h3>
                  <p className="text-sm text-gray-400 mb-6 leading-relaxed">
                    Entrepreneurs, educators, artists, students, policy shapers, makers, and the simply-curious. Come to learn. Stay for the conversations that start something new.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {['Innovation', 'Culture', 'Design', 'Impact'].map(tag => (
                      <span key={tag} className="text-[11px] text-gray-400">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        </>}

        {!is2027 && <section className="tickets-moments">
          <div className="tickets-shell tickets-moments__grid">
            <div><p className="tickets-eyebrow">From TEDxAmman 2025</p><h2>Ideas. Music.<br /><span>A shared moment.</span></h2><p>The talks were only part of the story. Music and connection brought the Roman Theatre to life, long after the first idea took the stage.</p><a href="/legacy#in-motion" className="tickets-text-link">Relive the 2025 edition<span aria-hidden="true">↗</span></a></div>
            <figure><div className="tickets-moments__film"><AmbientVideo src={performances2025[0].video} poster={performances2025[0].poster} description="An aerial view of the live band performing at the Roman Theatre during TEDxAmman 2025." /></div><figcaption><span>Live music at the Roman Theatre</span><span>TEDxAmman 2025</span></figcaption></figure>
          </div>
        </section>}

        {!is2027 && (
        <section className="py-24 bg-gray-50 overflow-hidden">
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-bold mb-6 text-gray-900 leading-tight">
                View the <span className="text-ted-red">TEDxAmman 2025 Speakers</span> &<br />the <span className="text-ted-red">TEDx Global Idea Search</span> Speakers
              </h2>
              <p className="text-lg text-gray-500 max-w-2xl mx-auto">
                Explore the full lineup, bios, and talk teasers - meet some of the most exciting voices shaping ideas across MENA.
              </p>
            </div>

            <div className="relative">
              <div
                ref={carouselRef}
                onScroll={handleScroll}
                className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar gap-6 pb-8 px-4"
              >
                {allSpeakers.map((speaker, i) => (
                  <div key={i} className="shrink-0 w-[280px] md:w-[320px] snap-center">
                    <motion.div
                      whileHover={{ y: -8 }}
                      className="bg-white/5 backdrop-blur-sm rounded-3xl overflow-hidden border border-gray-200 shadow-sm group h-full cursor-pointer hover:border-ted-red/50 transition-all duration-300"
                      onClick={() => setSelectedSpeaker(speaker)}
                    >
                      <div className="relative aspect-[4/5] bg-gray-200">
                        <img src={speaker.image} alt={speaker.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80" />
                        {speaker.isGlobal && (
                          <div className="absolute top-4 right-4 bg-ted-red text-white text-[10px] md:text-xs font-bold px-3 py-1 rounded-sm  tracking-wider uppercase">
                            Global Speaker
                          </div>
                        )}
                        <div className="absolute bottom-6 left-6 right-6 text-white transform transition-transform duration-300 group-hover:translate-y-[-4px]">
                          <h3 className="text-xl md:text-2xl font-bold mb-1 leading-tight">{speaker.name}</h3>
                          <p className="text-xs md:text-sm font-medium text-gray-300 line-clamp-2">{speaker.title}</p>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                ))}
              </div>

              {/* Carousel Dots */}
              <div className="flex justify-center gap-3 mt-8">
                {[...(Array(Math.ceil(allSpeakers.length / 3)).keys())].map(index => (
                  <button
                    key={index}
                    onClick={() => handleDotClick(index)}
                    aria-label={`Go to slide group ${index + 1}`}
                    className={`w-6 h-1 rounded-sm transition-all duration-300 ${activeSlide === index ? 'w-8 bg-ted-red' : 'bg-gray-300 hover:bg-gray-400'}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
        )}

        {/* ─── Terms & Conditions ─── */}
        <section id="terms" className="tickets-terms">
          <div className="tickets-shell">
            <p className="tickets-eyebrow">Before you book</p>
            <h2>Terms & Conditions</h2>
            <p className="text-gray-400 text-sm mb-10">Review the age requirement, ticket terms and entry rules before making your reservation.</p>

            <div className="space-y-8">
              <TicketPolicies collapsible />

              <div className="pt-6 border-t border-zinc-800">
                <p className="text-gray-400 text-sm"><strong>Event Organizer:</strong> TEDxAmman</p>
              </div>
            </div>
          </div>
        </section>

        {/* Speaker Popup Component */}
        <SpeakerPopup
          isOpen={!!selectedSpeaker}
          onClose={() => setSelectedSpeaker(null)}
          speaker={selectedSpeaker}
        />

        {/* Purchase Ticket Modal */}
        {purchasingTicket && (
          <div ref={checkoutDialog} role="dialog" aria-modal="true" aria-labelledby="ticket-checkout-title" tabIndex={-1} onKeyDown={handleCheckoutKey} className="ticket-checkout fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="ticket-checkout__panel bg-[#121212] border border-zinc-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-[#1a1a1a] flex-shrink-0">
                <div>
                  <h2 id="ticket-checkout-title" className="!text-xl font-bold text-white mb-1">Ticket checkout</h2>
                  <div className="flex items-center gap-3">
                    <p className="text-sm text-zinc-300">{purchasingTicket.name} · {money(purchasingTicket.price)} each</p>
                    {isRomanTheatre && !showPaymentForm && !purchaseSuccess && !unresolvedOrder && <button
                      type="button"
                      onClick={event => openSeatingMap(event.currentTarget)}
                      className="text-[10px] uppercase tracking-widest bg-zinc-800 text-gray-300 hover:text-white hover:bg-zinc-700 px-2 py-1 rounded transition-colors flex items-center gap-1"
                    >
                      <FiMap aria-hidden="true"/> Map
                    </button>}
                  </div>
                </div>
                <button type="button" onClick={resetModal} aria-label="Close checkout" disabled={isSubmitting || showPaymentForm} className="min-w-11 min-h-11 text-gray-400 hover:text-white disabled:opacity-35">
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto flex-grow hide-scrollbar">
                {unresolvedOrder ? (
                  <div ref={checkoutFeedback} tabIndex={-1} role="status" className="space-y-4 py-4">
                    <h3 className="text-xl font-semibold">Check your order status</h3>
                    <p className="text-sm leading-relaxed text-zinc-300">{unresolvedOrder.message}</p>
                    {unresolvedOrder.reference && <p className="text-sm text-zinc-300">Reference <strong className="text-white">{unresolvedOrder.reference}</strong></p>}
                    {unresolvedOrder.retry && <button type="button" disabled={isSubmitting}
                      onClick={() => { if (!checkoutBusy.current && unresolvedOrder.retry) void finalizePurchase(unresolvedOrder.retry, true); }}
                      className="rounded-xl bg-ted-red px-4 py-3 font-semibold text-white">
                      {isSubmitting ? 'Checking…' : 'Check this order again'}
                    </button>}
                    {unresolvedOrder.confirmation && unresolvedOrder.reference && <button type="button" disabled={isSubmitting}
                      onClick={() => {
                        if (!checkoutBusy.current && unresolvedOrder.confirmation && unresolvedOrder.reference) {
                          void confirmBankPayment(unresolvedOrder.confirmation, unresolvedOrder.reference, activeAttempt.current);
                        }
                      }}
                      className="rounded-xl bg-ted-red px-4 py-3 font-semibold text-white">
                      {isSubmitting ? 'Checking…' : 'Check payment confirmation'}
                    </button>}
                    <a href="/contact" className="tickets-text-link">Contact ticket support</a>
                  </div>
                ) : purchaseSuccess ? (
                  <div ref={checkoutFeedback} tabIndex={-1} role="status" className="space-y-4 py-4">
                    <h3 className="text-2xl font-semibold">{purchasePaymentStatus === 'PAID' ? 'Payment confirmed' : 'Order received'}</h3>
                    <p className="text-sm text-zinc-300">Order reference <strong className="text-white">{receipt.orderId}</strong></p>
                    <p className="text-sm leading-relaxed text-zinc-300">{purchasePaymentStatus === 'PAID'
                      ? 'Your QR tickets will be sent to the email address or addresses you selected at checkout.'
                      : bankCompletionStarted.current
                        ? 'Your payment is awaiting bank confirmation. Keep this order reference and check with ticket support before paying again.'
                        : 'Your order is awaiting payment confirmation. The ticketing team can issue QR tickets once payment is verified.'}</p>
                    <p className="text-sm text-zinc-400">{receipt.emailConfirmed
                      ? 'An order confirmation was sent to the buyer’s email. If it does not arrive, check your spam folder.'
                      : 'Keep this reference. If your confirmation email does not arrive, ticket support can look up your order.'}</p>
                    <button type="button" onClick={resetModal} className="w-full rounded-xl bg-white py-3 font-bold text-black">Done</button>
                  </div>
                ) : showPaymentForm ? (
                  <div className="bg-[#121212] rounded-2xl p-6 lg:p-8 border border-zinc-800 animate-fade-in flex flex-col items-center">
                    <h3 className="text-xl font-bold text-white mb-6">Complete Secure Payment</h3>
                    {paymentError && (
                      <div className="w-full mb-4 p-4 bg-red-900/20 border border-red-800/50 rounded-xl flex items-start gap-3 animate-fade-in">
                        <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-red-300">Payment Error</p>
                          <p className="text-xs text-red-200/70 mt-1">{paymentError}</p>
                        </div>
                        <button aria-label="Dismiss payment message" onClick={() => setPaymentError(null)} className="text-red-400 hover:text-red-200 transition-colors text-xs font-bold">✕</button>
                      </div>
                    )}
                    {isInitializingPayment && <p role="status" className="py-8 text-sm text-zinc-300">Connecting to the bank…</p>}
                    {isSubmitting && <p role="status" className="py-4 text-sm text-zinc-300">Confirming your reservation with the bank…</p>}
                    <div className={isInitializingPayment ? 'w-full' : 'w-full max-w-md min-h-[200px]'}>
                      <div id="baelab-payment-form" className="w-full"></div>
                    </div>
                    <button
                      onClick={cancelGateway}
                      disabled={isSubmitting}
                      className="mt-6 text-sm text-gray-500 hover:text-white"
                    >
                      Cancel and Return
                    </button>
                  </div>
                ) : (
                  <form id="checkout-form" aria-busy={isSubmitting} onSubmit={handlePurchaseSubmit}>
                    <fieldset disabled={isSubmitting} className="min-w-0 space-y-8">

                    {/* Payment Error Banner */}
                    {paymentError && (
                      <div ref={checkoutFeedback} tabIndex={-1} role="alert" className="p-4 bg-red-900/20 border border-red-800/50 rounded-xl flex items-start gap-3 animate-fade-in">
                        <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-red-300">Payment Error</p>
                          <p className="text-xs text-red-200/70 mt-1">{paymentError}</p>
                        </div>
                        <button type="button" aria-label="Dismiss payment message" onClick={() => setPaymentError(null)} className="text-red-400 hover:text-red-200 transition-colors text-xs font-bold">✕</button>
                      </div>
                    )}

                    {/* Quantity Selector */}
                    <div className="bg-[#1a1a1a] p-4 rounded-xl border border-zinc-800 flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white">Number of Tickets</h4>
                        <p className="text-xs text-gray-500">Up to {maxQuantity} {maxQuantity === 1 ? 'ticket' : 'tickets'} in this order</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          aria-label="Remove one ticket" disabled={quantity <= 1} onClick={() => changeQuantity(quantity - 1)}
                          className="w-11 h-11 disabled:opacity-35 rounded-full bg-zinc-800 flex items-center justify-center hover:bg-ted-red transition-colors"
                        >
                          <FiMinus />
                        </button>
                        <output aria-label="Ticket quantity" className="text-xl font-bold text-white w-6 text-center">{quantity}</output>
                        <button
                          type="button"
                          aria-label="Add one ticket" disabled={quantity >= maxQuantity} onClick={() => changeQuantity(quantity + 1)}
                          className="w-11 h-11 disabled:opacity-35 rounded-full bg-zinc-800 flex items-center justify-center hover:bg-ted-red transition-colors"
                        >
                          <FiPlus />
                        </button>
                      </div>
                    </div>

                    {/* Delivery Options (Only if > 1 ticket) */}
                    {quantity > 1 && (
                      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-zinc-800">
                        <h4 className="font-bold text-white mb-3">Ticket Delivery Option</h4>
                        <div className="space-y-3">
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="radio"
                              name="sendMethod"
                              value="individual"
                              checked={sendMethod === 'individual'}
                              onChange={() => setSendMethod('individual')}
                              className="w-4 h-4 text-ted-red bg-zinc-900 border-zinc-700 focus:ring-ted-red"
                            />
                            <span className="text-sm text-gray-300">Send an individual ticket to each attendee's email</span>
                          </label>
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="radio"
                              name="sendMethod"
                              value="buyer"
                              checked={sendMethod === 'buyer'}
                              onChange={() => setSendMethod('buyer')}
                              className="w-4 h-4 text-ted-red bg-zinc-900 border-zinc-700 focus:ring-ted-red"
                            />
                            <span className="text-sm text-gray-300">Send all {quantity} tickets to my email only (Buyer)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Attendees List */}
                    <div className="space-y-8 mt-4">
                      {attendees.map((attendee, index) => (
                        <div role="group" aria-label={`Attendee ${index + 1}`} key={index} className="bg-[#151515] p-5 pt-8 rounded-xl border border-zinc-800 relative">
                          <div className="absolute -top-3 left-4 bg-ted-red text-white text-[10px] font-black px-3 py-1 rounded-md tracking-widest uppercase shadow-lg">
                            Attendee {index + 1}
                          </div>

                          <div className="space-y-4">
                            <div>
                              <label htmlFor={`attendee-${index}-fullName`} className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Full Name</label>
                              <input id={`attendee-${index}-fullName`} maxLength={160} autoComplete={`section-attendee${index} name`} required type="text" value={attendee.fullName} onChange={e => updateAttendee(index, 'fullName', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter full name" />
                            </div>
                            {(sendMethod === 'individual' || index === 0) && (
                              <div>
                                <label htmlFor={`attendee-${index}-email`} className="block text-xs text-gray-400 uppercase tracking-widest mb-1">
                                  {index === 0 ? 'Email (To receive QR code)' : 'Attendee Email (To receive their QR code)'}
                                </label>
                                <input id={`attendee-${index}-email`} autoComplete={`section-attendee${index} email`} required type="email" value={attendee.email} onChange={e => updateAttendee(index, 'email', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter email address" />
                              </div>
                            )}
                            <div>
                              <label htmlFor={`attendee-${index}-phoneNumber`} className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Phone Number</label>
                              <input id={`attendee-${index}-phoneNumber`} minLength={7} maxLength={40} autoComplete={`section-attendee${index} tel`} required type="tel" value={attendee.phoneNumber} onChange={e => updateAttendee(index, 'phoneNumber', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter phone number" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label htmlFor={`attendee-${index}-age`} className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Age</label>
                                <input id={`attendee-${index}-age`} required type="number" min="12" max="120" value={attendee.age} onChange={e => updateAttendee(index, 'age', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter age" />
                              </div>
                              <div>
                                <label htmlFor={`attendee-${index}-sex`} className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Sex</label>
                                <select id={`attendee-${index}-sex`} value={attendee.sex} onChange={e => updateAttendee(index, 'sex', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-ted-red transition-colors">
                                  <option>Male</option>
                                  <option>Female</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Promo Code Input */}
                    <div className="mt-8 mb-6">
                      <label htmlFor="ticket-promo" className="block text-xs text-gray-400 uppercase tracking-widest mb-2">Promo code (optional)</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          id="ticket-promo" value={promoCodeInput}
                          onChange={e => { setPromoCodeInput(e.target.value); setPromoError(''); }}
                          placeholder="Enter code"
                          className="min-w-0 flex-1 bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-ted-red transition-colors uppercase"
                          disabled={!!appliedPromo}
                        />
                        {!appliedPromo ? (
                          <button
                            type="button"
                            onClick={validatePromoCode}
                            disabled={isValidatingPromo || !promoCodeInput.trim()}
                            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-bold transition-colors disabled:opacity-50"
                          >
                            {isValidatingPromo ? '...' : 'Apply'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setAppliedPromo(null); setPromoCodeInput(''); }}
                            className="px-4 py-2 bg-red-900/30 text-red-500 hover:bg-red-900/50 rounded-lg font-bold transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {promoError && <p role="alert" className="text-red-400 text-xs mt-2">{promoError}</p>}
                      {appliedPromo && <p role="status" className="text-green-400 text-xs mt-2">Promo code '{appliedPromo.code}' applied!</p>}
                    </div>

                    {/* Payment Method Selection */}
                    <div className="mb-6">
                      <label className="block text-xs text-gray-400 uppercase tracking-widest mb-3 font-bold">Select Payment Method</label>
                      <div className="grid grid-cols-1 gap-3 mb-3">

                        {cardPaymentsAvailable ? <>
                        {/* Credit / Debit Card */}
                        <button type="button" aria-pressed={paymentMethod === 'credit_card'} onClick={() => setPaymentMethod('credit_card')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 group ${paymentMethod === 'credit_card' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'credit_card' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'credit_card' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2" strokeWidth="1.5" /><path d="M2 10h20" strokeWidth="1.5" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'credit_card' ? 'text-white' : 'text-gray-300'}`}>Credit / Debit Card or wallet</span>
                            <span className="text-[11px] text-gray-400">Visa and Mastercard via Bank al Etihad. Available wallets appear in the bank checkout.</span>
                          </div>
                          <div className={`flex gap-1.5 items-center ${paymentMethod === 'credit_card' ? 'opacity-100' : 'opacity-40'}`}>
                            <span className="text-xs bg-zinc-800 px-1.5 py-0.5 rounded font-bold text-gray-300">VISA</span>
                            <span className="text-xs bg-zinc-800 px-1.5 py-0.5 rounded font-bold text-gray-300">MC</span>
                          </div>
                          {paymentMethod === 'credit_card' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        </> : <p className="text-xs text-zinc-400">Card and wallet checkout are currently unavailable.</p>}
                        {/* CliQ */}
                        <button type="button" aria-pressed={paymentMethod === 'cliq'} onClick={() => setPaymentMethod('cliq')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'cliq' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'cliq' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'cliq' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'cliq' ? 'text-white' : 'text-gray-300'}`}>CliQ Instant Transfer</span>
                            <span className="text-[11px] text-gray-500">Use your registered bank alias</span>
                          </div>
                          {paymentMethod === 'cliq' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* Bank al Etihad Direct */}
                        <button type="button" aria-pressed={paymentMethod === 'etihad'} onClick={() => setPaymentMethod('etihad')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'etihad' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'etihad' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'etihad' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'etihad' ? 'text-white' : 'text-gray-300'}`}>Bank al Etihad Transfer</span>
                            <span className="text-[11px] text-gray-500">Transfer using your Bank al Etihad account</span>
                          </div>
                          {paymentMethod === 'etihad' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* Cash on Delivery */}
                        <button type="button" aria-pressed={paymentMethod === 'cash_on_delivery'} onClick={() => setPaymentMethod('cash_on_delivery')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'cash_on_delivery' ? 'bg-amber-500/10 border-amber-500 shadow-lg shadow-amber-500/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'cash_on_delivery' ? 'bg-amber-500/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'cash_on_delivery' ? 'text-amber-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'cash_on_delivery' ? 'text-white' : 'text-gray-300'}`}>Cash on Delivery</span>
                            <span className="text-[11px] text-gray-500">Pay in cash - 3.500 JOD delivery fee applies</span>
                          </div>
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${paymentMethod === 'cash_on_delivery' ? 'bg-amber-500/20 text-amber-400' : 'bg-zinc-800 text-gray-500'}`}>+3.5 JOD</span>
                          {paymentMethod === 'cash_on_delivery' && <div className="w-2 h-2 rounded-full bg-amber-400 shrink-0 animate-pulse" />}
                        </button>
                      </div>

                      {/* CliQ Alias Input */}
                      {paymentMethod === 'cliq' && (
                        <div className="bg-[#0a0a0a] p-4 rounded-xl border border-ted-red/30 mb-4 animate-fade-in">
                          <label htmlFor="ticket-cliq" className="block text-xs text-gray-400 mb-2 font-bold uppercase tracking-wider">CliQ Alias</label>
                          <input
                            type="text"
                            id="ticket-cliq" minLength={3} maxLength={100} value={cliqAlias}
                            onChange={(e) => setCliqAlias(e.target.value)}
                            placeholder="e.g. AHMAD123"
                            className="w-full bg-[#1a1a1a] border border-zinc-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-ted-red transition-colors"
                            required
                          />
                          <p className="text-[10px] text-gray-500 mt-2">Use your registered CliQ alias so the ticketing team can match your payment.</p>
                        </div>
                      )}

                      {/* Cash on Delivery - Address Input */}
                      {paymentMethod === 'cash_on_delivery' && (
                        <div className="bg-[#0a0a0a] p-4 rounded-xl border border-amber-500/30 mb-4 animate-fade-in">
                          <div className="flex items-center gap-2 mb-3">
                            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                            <span className="text-xs text-amber-300 font-bold">Ticket will not be issued until payment is confirmed</span>
                          </div>
                          <label htmlFor="ticket-address" className="block text-xs text-gray-400 mb-2 font-bold uppercase tracking-wider">Full delivery address</label>
                          <textarea
                            id="ticket-address" maxLength={500} autoComplete="street-address" value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Enter your full address: Street name, Building number, Floor, Area/District, City, Jordan"
                            rows={3}
                            className="w-full bg-[#1a1a1a] border border-zinc-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-amber-500 transition-colors resize-none"
                            required
                            minLength={15}
                          />
                          <p className="text-xs text-zinc-400 mt-2">Your order total includes the 3.500 JOD delivery fee. The ticketing team verifies payment before issuing tickets.</p>
                        </div>
                      )}
                    </div>

                    {/* Detailed Cost Calculation */}
                    <div className="bg-[#0a0a0a] rounded-lg p-5 mb-6 border border-zinc-800 space-y-3">
                      <h4 className="text-white font-bold mb-2 uppercase tracking-widest text-xs border-b border-zinc-800 pb-2">Order Summary</h4>

                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">Total Amount ({quantity} x {purchasingTicket.price.toFixed(3)})</span>
                        <span className="text-white font-medium">{(purchasingTicket.price * quantity).toFixed(3)} JOD</span>
                      </div>

                      {appliedPromo && (() => {
                        const base = purchasingTicket.price * quantity;
                        const discount = appliedPromo.type === 'percentage'
                          ? base * (appliedPromo.value / 100)
                          : appliedPromo.value;
                        return (
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-ted-red">Discount ({appliedPromo.code})</span>
                            <span className="text-ted-red font-medium">- {roundJod(Math.min(discount, base)).toFixed(3)} JOD</span>
                          </div>
                        );
                      })()}

                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">{paymentMethod === 'cash_on_delivery' ? 'Delivery Fee' : <>Online Fees {paymentMethod === 'cliq' && <span className="text-[10px] text-gray-600 ml-1">(inc. CliQ fee)</span>}</>}</span>
                        <span className="text-gray-400 font-medium">+ {calculateServiceCharge(purchasingTicket.price * quantity, paymentMethod).toFixed(3)} JOD</span>
                      </div>

                      <div className="border-t border-zinc-800 my-2 pt-3 flex justify-between items-center">
                        <span className="text-gray-200 font-bold uppercase tracking-widest text-sm">Order total</span>
                        <span className="text-2xl font-black text-white">
                          {money(netTotalDisplay)}
                        </span>
                      </div>
                    </div>

                  {/* Terms Agreement */}
                  <div className="flex items-start gap-3 mb-6">
                    <input
                      type="checkbox"
                      id="ticket-agreement"
                      required
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-gray-300 text-ted-red focus:ring-ted-red"
                    />
                    <label htmlFor="ticket-agreement" className="text-xs text-gray-400 leading-relaxed cursor-pointer">
                      I agree to the <button type="button" onClick={() => setShowTermsModal(true)} className="text-ted-red underline hover:text-red-400">TEDxAmman Terms & Conditions</button>, including the entry policy, security search consent, and age limits. Tickets are non-refundable unless the organizers cancel the entire event.
                    </label>
                  </div>

                    </fieldset>
                  </form>
                )}
              </div>

              {/* Modal Footer (Fixed at bottom) */}
              {!purchaseSuccess && !unresolvedOrder && !showPaymentForm && (
                <div className="p-6 border-t border-zinc-800 bg-[#1a1a1a] flex-shrink-0">

                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmitting || isValidatingPromo || !agreedToTerms}
                    className={`w-full py-4 font-bold rounded-xl uppercase tracking-widest transition-all ${isSubmitting || isValidatingPromo || !agreedToTerms
                      ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                      : 'bg-ted-red text-white hover:bg-red-700 shadow-lg hover:shadow-red-900/50'
                      }`}
                  >
                    {isSubmitting ? 'Placing order…' : `${paymentMethod === 'credit_card' ? 'Continue to bank' : 'Place order'} · ${money(netTotalDisplay)}`}
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* Terms & Conditions Inner Modal */}
        {showTermsModal && (
          <dialog ref={termsDialog} aria-labelledby="ticket-terms-title" onCancel={() => setShowTermsModal(false)} className="ticket-overlay">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#121212] border border-zinc-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-[#1a1a1a] flex-shrink-0">
                <h3 id="ticket-terms-title" className="text-xl font-bold text-white">TEDxAmman Terms & Conditions</h3>
                <button type="button" aria-label="Close terms" onClick={() => setShowTermsModal(false)} className="text-gray-400 hover:text-white">✕</button>
              </div>
              <div className="p-6 overflow-y-auto flex-grow hide-scrollbar space-y-6">
                <TicketPolicies />
              </div>
              <div className="p-6 border-t border-zinc-800 bg-[#1a1a1a] flex-shrink-0">
                <button
                  onClick={() => {
                    setAgreedToTerms(true);
                    setShowTermsModal(false);
                  }}
                  className="w-full py-3 bg-ted-red text-white font-bold rounded-xl hover:bg-red-700 transition-colors"
                >
                  I Agree & Accept
                </button>
              </div>
            </motion.div>
          </dialog>
        )}

        {/* Seating Map Fullscreen Modal */}
        {showMapModal && (
          <dialog ref={mapDialogRef} onCancel={event => { event.preventDefault(); setShowMapModal(false); }} aria-labelledby="tickets-map-dialog-title" className="ticket-overlay" onClick={event => { if (event.target === event.currentTarget) setShowMapModal(false); }}>
            <TicketSeatingMap
              ticketName={purchasingTicket?.name ?? previewTicket?.name}
              zone={purchasingTicket ? seatingZones[purchasingTicket.name] : previewZone}
              preliminary={is2027}
              classPicker={!purchasingTicket && ticketTiers.length > 1 ? { options: ticketTiers, onSelect: setViewedTicketName } : undefined}
              onClose={() => setShowMapModal(false)}
            />
          </dialog>
        )}

      </div>
    </>
  );

}
