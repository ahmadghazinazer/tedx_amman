import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMapPin, FiClock, FiCheck, FiInfo, FiCalendar, FiAlertCircle, FiPlus, FiMinus, FiMenu, FiX, FiZoomIn, FiMap } from 'react-icons/fi';
import { supabase } from '../lib/supabase';

// Hero
import venueMobile from '../assets/venue/roman-theatre-flickr-mobile.webp';
import venueDesktop from '../assets/venue/roman-theatre-flickr-1920.webp';
import venueDesktop4k from '../assets/venue/roman-theatre-flickr-3840.webp';
import venueDesktopOriginal from '../assets/venue/roman-theatre-flickr-5472.webp';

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
import imgTima from '../../assets/timashomali.jpg?optimized';
import imgGaith from '../../assets/Gaith-3 BW 90 - Gaith Kawar.jpg?optimized';

// Placeholders
import SpeakerPopup from '../components/SpeakerPopup';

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
  description?: string;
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
import seatingMapImg from '../assets/TEDxAmmanstageseeting.webp';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, is2027Edition, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';

const allSpeakers = [...mainSpeakers, ...globalSpeakers];

export default function Tickets() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const venuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = venuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);
  const venueLabel = venuePublished ? settings.venueName : 'Venue To Be Announced';
  const themeLabel = settings.themeName.trim().toLowerCase() === 'to be announced'
    ? 'Theme To Be Announced'
    : settings.themeName;
  const [inventory, setInventory] = useState<Array<{name: string; status: string; remaining: number | null; available: boolean}> | null>(null);
  const [inventoryError, setInventoryError] = useState('');
  const [inventoryAttempt, setInventoryAttempt] = useState(0);
  useEffect(() => {
    if (settings.statusTicketSales !== 'OPEN') return;
    const controller = new AbortController();
    setInventory(null); setInventoryError('');
    fetch('/.netlify/functions/public-ticket-inventory', {signal: controller.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok || typeof data.salesOpen !== 'boolean' || !Array.isArray(data.inventory)) throw new Error(data.error || 'Unable to verify ticket availability.');
        if (!controller.signal.aborted) setInventory(data.salesOpen ? data.inventory : []);
      }).catch(error => { if (!controller.signal.aborted) setInventoryError(error instanceof Error ? error.message : 'Unable to verify ticket availability.'); });
    return () => controller.abort();
  }, [settings.statusTicketSales, inventoryAttempt]);
  const ticketTiers = TICKET_TIERS.filter(tier => settings.statusTicketSales !== 'OPEN' || !inventory || inventory.some(item => item.name === tier.name))
    .map(tier => {
      const live = inventory?.find(item => item.name === tier.name);
      return {...tier, isSoldOut: tier.isSoldOut || live?.status === 'sold_out' || live?.remaining === 0,
        unavailable: settings.statusTicketSales === 'OPEN' && (!live?.available || live.status !== 'active')};
    });
  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedSpeaker, setSelectedSpeaker] = useState<any>(null);
  const is2027 = is2027Edition(settings);

  // Checkout Modal State
  const [purchasingTicket, setPurchasingTicket] = useState<any>(null);
  const [quantity, setQuantity] = useState(1);
  const [attendees, setAttendees] = useState<any[]>([
    { fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' }
  ]);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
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
  const [paymentSessionToken, setPaymentSessionToken] = useState<string | null>(null);
  const [isInitializingPayment, setIsInitializingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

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

    return fee;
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

  // Update attendees array when quantity changes
  useEffect(() => {
    if (quantity > attendees.length) {
      const newAttendees = [...attendees];
      for (let i = attendees.length; i < quantity; i++) {
        newAttendees.push({ fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' });
      }
      setAttendees(newAttendees);
    } else if (quantity < attendees.length) {
      setAttendees(attendees.slice(0, quantity));
    }
  }, [quantity]);

  const updateAttendee = (index: number, field: string, value: string) => {
    const updated = [...attendees];
    updated[index] = { ...updated[index], [field]: value };
    setAttendees(updated);
  };

  const validatePromoCode = async () => {
    if (!promoCodeInput.trim()) return;
    setIsValidatingPromo(true);
    setPromoError('');
    try {
      const response = await fetch('/.netlify/functions/validate-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoCodeInput, ticketType: purchasingTicket?.name || '', buyerEmail: attendees[0]?.email || '' })
      });

      const data = await response.json();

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
    } catch (e) {
      setPromoError('Error validating code.');
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) return;

    // Calculate Financials
    const baseCost = purchasingTicket.price * quantity;
    let discountAmount = 0;
    if (appliedPromo) {
      if (appliedPromo.type === 'percentage') {
        discountAmount = baseCost * (appliedPromo.value / 100);
      } else {
        discountAmount = appliedPromo.value; // applied to the total order
      }
      if (discountAmount > baseCost) discountAmount = baseCost;
    }

    const serviceCharge = calculateServiceCharge(baseCost, paymentMethod);
    const netTotal = baseCost - discountAmount + serviceCharge;

    if (paymentMethod === 'cash_on_delivery') {
      if (!deliveryAddress.trim() || deliveryAddress.trim().length < 15) {
        setPaymentError('Please enter your full delivery address (minimum 15 characters).');
        return;
      }
    }

    if (paymentMethod === 'credit_card' || paymentMethod === 'apple_pay') {
      initializeBankAlEtihad(netTotal);
      return;
    }

    setIsSubmitting(true);

    try {
      await finalizePurchase(netTotal, baseCost, discountAmount, serviceCharge, null);
    } catch (err) {
      console.error(err);
      setPaymentError('Network error. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadPaymentSdk = (url: string, integrity: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${url}"]`)) return resolve();
      const script = document.createElement("script");
      script.src = url;
      script.async = true;
      if (integrity) {
        script.integrity = integrity;
        script.crossOrigin = "anonymous";
      }
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load payment SDK"));
      document.body.appendChild(script);
    });
  };

  const initializeBankAlEtihad = async (netTotal: number) => {
    setIsInitializingPayment(true);
    setShowPaymentForm(true);
    setPaymentError(null);
    try {
      const response = await fetch('/.netlify/functions/create-payment-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketType: purchasingTicket!.name,
          quantity,
          paymentMethod,
          promoCodeId: appliedPromo?.id || null,
          buyerEmail: attendees[0]?.email || ''
        })
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Failed to create payment session with Bank al Etihad');

      // Store both the bank token and our internal session ID for verification
      setPaymentSessionToken(data.token);
      const serverSessionId = data.sessionId; // Our anti-fraud session ID

      await loadPaymentSdk(data.clientLibrary, data.clientLibraryIntegrity);

      // @ts-ignore
      const accept = await Accept(data.token);
      const up = await accept.unifiedPayments();

      setIsInitializingPayment(false);

      const transientToken = await up.show({
        containers: { paymentSelection: "#baelab-payment-form" }
      });

      // Once the user completes the form and we get the transient token
      const result = await up.complete(transientToken);

      if (result.status === "COMPLETED") {
        setIsSubmitting(true);
        // Calculate financials again to pass to finalize
        const baseCost = purchasingTicket!.price * quantity;
        let discountAmount = 0;
        if (appliedPromo) {
          discountAmount = appliedPromo.type === 'percentage' ? baseCost * (appliedPromo.value / 100) : appliedPromo.value;
          if (discountAmount > baseCost) discountAmount = baseCost;
        }
        const serviceCharge = calculateServiceCharge(baseCost, paymentMethod);

        const verifiedPricing = data.pricing;
        await finalizePurchase(
          verifiedPricing?.totalCost ?? netTotal,
          verifiedPricing?.baseCost ?? baseCost,
          verifiedPricing?.discountAmount ?? discountAmount,
          verifiedPricing?.serviceCharge ?? serviceCharge,
          transientToken,
          serverSessionId,
        );
      } else {
        setPaymentError('Payment was declined. Please try again or use a different card.');
        setShowPaymentForm(false);
      }
    } catch (err: any) {
      console.error(err);
      setPaymentError(err.message || 'Payment initialization failed. Please try again.');
      setShowPaymentForm(false);
    } finally {
      setIsInitializingPayment(false);
      setIsSubmitting(false);
    }
  };

  const finalizePurchase = async (netTotal: number, baseCost: number, discountAmount: number, serviceCharge: number, transientToken: any, sessionId?: string) => {
    const response = await fetch('/.netlify/functions/purchase-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketType: purchasingTicket!.name,
        attendees: attendees,
        sendMethod: quantity > 1 ? sendMethod : 'individual',
        baseCost: baseCost,
        promoCodeId: appliedPromo?.id || null,
        discountAmount: discountAmount,
        serviceCharge: serviceCharge,
        totalCost: netTotal,
        paymentMethod: paymentMethod,
        cliqAlias: cliqAlias,
        paymentToken: transientToken,
        paymentSessionId: sessionId || null,
        deliveryAddress: paymentMethod === 'cash_on_delivery' ? deliveryAddress : null
      })
    });

    if (response.ok) {
      const result = await response.json();
      setPurchasePaymentStatus(result.paymentStatus === 'PAID' ? 'PAID' : 'PENDING');
      setPurchaseSuccess(true);
      setShowPaymentForm(false);
    } else {
      setPaymentError('Failed to process tickets. Please try again or contact support.');
    }
  };

  const resetModal = () => {
    setPurchasingTicket(null);
    setPurchaseSuccess(false);
    setPurchasePaymentStatus('PENDING');
    setQuantity(1);
    setAttendees([{ fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' }]);
    setAgreedToTerms(false);
    setPromoCodeInput('');
    setAppliedPromo(null);
    setPromoError('');
    setSendMethod('individual');
    setPaymentError(null);
    setDeliveryAddress('');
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
    netTotalDisplay = Math.max(0, baseCostDisplay - discountDisplay + serviceChargeDisplay);
  }

  return (
    <>
      <SEO title={`Get Tickets - TEDxAmman ${conferenceYear}`} description={`Purchase tickets for TEDxAmman ${conferenceYear}. Multiple tiers are available, including VIP and networking packages.`} />
      <div className="bg-[#0a0a0a] min-h-screen font-sans text-gray-100 pb-20 overflow-x-hidden">

        {/* ─── Hero Section ─── */}
        <section className="relative h-[100dvh] flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <picture>
              <source media="(min-width: 768px)" srcSet={`${venueDesktop} 1920w, ${venueDesktop4k} 3840w, ${venueDesktopOriginal} 5472w`} sizes="(min-aspect-ratio: 3/2) 100vw, 150vh" />
              <img src={venueMobile} alt="The TEDxAmman stage and audience at the Roman Theatre in downtown Amman" fetchPriority="high" decoding="async" width={1280} height={1707} className="w-full h-full object-cover object-[70%_center] md:object-[center_45%]" />
            </picture>
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-black/90" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 text-white text-sm md:text-base font-semibold mb-6"
            >
              {conferenceDateLabel}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-4xl md:text-6xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight leading-tight"
            >
              TEDxAmman Conference<br />
              <span className="text-3xl md:text-5xl font-light text-gray-300">{themeLabel}</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.5 }}
              className="text-lg md:text-xl text-gray-200 font-light max-w-3xl leading-relaxed mb-10 italic"
            >
              {isRomanTheatre
                ? '"Step into history and light up your curiosity at the largest TEDx gathering in MENA. Under Amman’s sky, inside a 2,000-year-old Roman Theater, join thousands of dreamers, builders, and doers for an unforgettable night of ideas."'
                : '"TEDxAmman returns with bold ideas, remarkable voices, and a conference experience created for curious minds across Jordan and the region."'}
            </motion.p>

            <div className="flex flex-col sm:flex-row items-center gap-6 text-sm md:text-base text-white">
              <div className="flex items-center gap-2 bg-black/40 px-4 py-2 rounded-lg backdrop-blur-sm">
                <FiMapPin className="text-ted-red w-5 h-5" />
                <span>{venueLabel}</span>
              </div>
              <div className="flex items-center gap-2 bg-black/40 px-4 py-2 rounded-lg backdrop-blur-sm">
                <FiClock className="text-ted-red w-5 h-5" />
                <span>Conference schedule to be announced</span>
              </div>
            </div>

            <div className="mt-8 text-sm text-gray-400 uppercase tracking-widest font-semibold">
              One conference • Thousands of minds • Ideas that linger
            </div>
          </div>
        </section>

        {/* ─── Networking Ticket Warning Banner ─── */}
        <section className="py-8 relative z-20">
          <div className="max-w-4xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-zinc-900 border border-ted-red/30 rounded-2xl p-6 shadow-2xl flex flex-col sm:flex-row gap-6 items-center relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-2 h-full bg-ted-red" />
              <div className="text-4xl pl-4 text-ted-red"><FiAlertCircle /></div>
              <div className="flex-1 space-y-2 text-gray-200">
                <h3 className="text-xl font-bold text-white uppercase tracking-wider">Networking Ticket Holders - Luxury Dinner</h3>
                <p className="text-sm leading-relaxed text-gray-300">
                  A special Luxury Networking Dinner will be held at <strong className="text-white">Signia by Hilton Amman</strong>. The confirmed date and time will be announced directly to networking ticket holders.
                </p>
                <div className="flex flex-wrap gap-4 mt-2 text-xs font-semibold text-gray-400">
                  <span className="flex items-center gap-1"><FiCheck className="text-ted-red" /> Networking ticket required</span>
                  <span className="flex items-center gap-1"><FiClock className="text-ted-red" /> Date to be announced</span>
                  <span className="flex items-center gap-1"><FiMapPin className="text-ted-red" /> Signia by Hilton Amman</span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── Ticket Packages ─── */}
        <section className="py-24 bg-[#050505] relative" id="ticket-packages">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/40 to-transparent" />
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-white drop-shadow-sm">
                Event <span className="text-ted-red">Tickets</span>
              </h2>
              <p className="text-lg text-gray-400 max-w-2xl mx-auto">
                Special Early Bird discount will be announced soon. Secure your seat when tickets go live.
              </p>
            </div>

            <div className="flex flex-col gap-6 max-w-5xl mx-auto">
              {inventoryError && <div role="alert" className="rounded-xl border border-red-500/30 p-4 text-red-300">{inventoryError} <button type="button" onClick={() => setInventoryAttempt(value => value + 1)} className="ml-3 underline">Retry availability</button></div>}
              {settings.statusTicketSales === 'OPEN' && inventory?.length === 0 && <p className="text-center text-zinc-400">No ticket classes are currently available. Please check back soon.</p>}
              {ticketTiers.map((ticket, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1, duration: 0.5 }}
                  className={`relative flex flex-col md:flex-row items-stretch rounded-2xl overflow-hidden border ${ticket.theme.border} ${ticket.theme.bg} shadow-2xl group transition-transform duration-300 hover:scale-[1.01]`}
                >
                  {/* Left side: Content */}
                  <div className="flex-grow p-6 md:p-8 flex flex-col justify-center">
                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      <h3 className={`text-2xl font-bold ${ticket.theme.text} uppercase tracking-wider`}>{ticket.name}</h3>
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-sm uppercase tracking-widest ${
                        (settings.statusTicketSales === 'SOLD_OUT' || ticket.isSoldOut)
                          ? 'bg-red-900/50 text-red-300 border border-red-700/50'
                          : settings.statusTicketSales === 'COMING_SOON'
                            ? 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                            : settings.statusTicketSales === 'WAITLIST'
                              ? 'bg-yellow-900/50 text-yellow-500 border border-yellow-700/50'
                              : ticket.theme.tag
                        }`}>
                        {(settings.statusTicketSales === 'SOLD_OUT' || ticket.isSoldOut)
                          ? 'Sold Out'
                          : settings.statusTicketSales === 'COMING_SOON'
                            ? 'Coming Soon'
                            : settings.statusTicketSales === 'WAITLIST'
                              ? 'Waitlist'
                              : ticket.unavailable ? (inventory ? 'Unavailable' : 'Checking availability') : 'Available'}
                      </span>
                    </div>
                    <p className="text-gray-300 text-sm md:text-base leading-relaxed max-w-2xl">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Perforation line (hidden on mobile, visible on md+) */}
                  <div className="hidden md:flex flex-col items-center justify-center relative w-1 border-l-2 border-dashed border-white/20">
                    <div className="absolute top-[-10px] left-[-10px] w-5 h-5 bg-[#050505] rounded-full"></div>
                    <div className="absolute bottom-[-10px] left-[-10px] w-5 h-5 bg-[#050505] rounded-full"></div>
                  </div>

                  {/* Mobile divider */}
                  <div className="md:hidden border-t-2 border-dashed border-white/20 relative">
                    <div className="absolute left-[-10px] top-[-10px] w-5 h-5 bg-[#050505] rounded-full"></div>
                    <div className="absolute right-[-10px] top-[-10px] w-5 h-5 bg-[#050505] rounded-full"></div>
                  </div>

                  <div className="w-full md:w-64 p-6 md:p-8 flex flex-col justify-center items-center text-center bg-black/60 backdrop-blur-md shrink-0">
                    <div className={`text-3xl font-black mb-1 ${ticket.theme.text}`}>
                      {settings.statusTicketSales === 'COMING_SOON' ? 'TBA' : `${ticket.price} JOD`}
                    </div>
                    <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-6">
                      {settings.statusTicketSales === 'COMING_SOON' ? 'Price TBA' : 'Per Ticket'}
                    </div>

                    {settings.statusTicketSales === 'COMING_SOON' ? (
                      <button disabled className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-widest uppercase transition-all duration-300 bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700`}>
                        Coming Soon
                      </button>
                    ) : settings.statusTicketSales === 'SOLD_OUT' || ticket.isSoldOut ? (
                      <button disabled className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-widest uppercase transition-all duration-300 bg-red-900/30 text-red-500 cursor-not-allowed border border-red-900/50`}>
                        Sold Out
                      </button>
                    ) : settings.statusTicketSales === 'WAITLIST' ? (
                      <a href="/contact" className={`block w-full py-3.5 rounded-xl font-bold text-sm tracking-widest uppercase transition-all duration-300 border border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10`}>
                        Join Waitlist
                      </a>
                    ) : ticket.unavailable ? (
                      <button disabled className="w-full py-3.5 rounded-xl bg-zinc-800 text-zinc-500 font-bold text-sm">{inventory ? 'Unavailable' : inventoryError ? 'Availability unavailable' : 'Checking availability…'}</button>
                    ) : (
                      <button
                        onClick={() => { setQuantity(1); setPurchasingTicket(ticket); }}
                        className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-widest uppercase transition-all duration-300 ${ticket.theme.btn}`}
                      >
                        Buy Ticket
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Venue details are shown only when they have been formally published. */}
        {isRomanTheatre ? (
        <section className="py-24 bg-[#050505] border-t border-zinc-900 relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/30 to-transparent" />
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-black text-white mb-4 uppercase tracking-tight">
                Venue & <span className="text-ted-red">Seating Map</span>
              </h2>
              <p className="text-gray-400 max-w-2xl mx-auto">
                Find your seat and view the layout of the historic Roman Theater.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
              {/* Seating Map */}
              <div className="bg-[#0a0a0a] rounded-2xl border border-zinc-800/50 p-4 md:p-8 flex flex-col items-center justify-center shadow-2xl">
                <h3 className="text-lg font-bold text-white mb-6 uppercase tracking-widest text-center">Roman Theater Layout</h3>
                <div
                  className="w-full bg-white rounded-xl overflow-hidden p-2 shadow-inner relative group cursor-zoom-in"
                  onClick={() => setShowMapModal(true)}
                >
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                    <span className="bg-ted-red text-white font-bold px-4 py-2 rounded-lg text-sm tracking-widest uppercase flex items-center gap-2">
                      <FiZoomIn className="text-xl" /> Click to Zoom
                    </span>
                  </div>
                  <img
                    src={seatingMapImg}
                    alt="Roman Theater Seating Map"
                    className="w-full h-auto object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
              </div>

              {/* Location Details */}
              <div className="flex flex-col gap-8">
                <div className="bg-gradient-to-br from-[#121212] to-[#0a0a0a] rounded-2xl border border-zinc-800/50 p-8 shadow-2xl">
                  <h3 className="text-lg font-bold text-ted-red mb-6 uppercase tracking-widest border-b border-zinc-800/50 pb-4">Location Details</h3>

                  <div className="space-y-4 text-sm text-gray-300">
                    <div className="flex justify-between border-b border-zinc-800/30 pb-2">
                      <span className="text-gray-500 uppercase tracking-wider text-[10px]">Country</span>
                      <span className="font-bold text-white">Jordan</span>
                    </div>
                    <div className="flex justify-between border-b border-zinc-800/30 pb-2">
                      <span className="text-gray-500 uppercase tracking-wider text-[10px]">City</span>
                      <span className="font-bold text-white">Amman</span>
                    </div>
                    <div className="flex justify-between border-b border-zinc-800/30 pb-2">
                      <span className="text-gray-500 uppercase tracking-wider text-[10px]">English Address</span>
                      <span className="font-bold text-white text-right">The Roman Theater | Downtown Amman</span>
                    </div>
                    <div className="flex justify-between border-b border-zinc-800/30 pb-2">
                      <span className="text-gray-500 uppercase tracking-wider text-[10px]">Arabic Address</span>
                      <span className="font-bold text-white text-right" dir="rtl">المدرج الروماني | وسط عمان</span>
                    </div>
                    <div className="pt-2">
                      <a
                        href="https://maps.app.goo.gl/gs9kJKQrJKEK6B4H6"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-ted-red hover:text-white transition-colors text-xs uppercase tracking-widest font-bold bg-ted-red/10 px-4 py-2 rounded-lg border border-ted-red/20 hover:bg-ted-red hover:border-ted-red"
                      >
                        Open in Google Maps ↗
                      </a>
                    </div>
                  </div>
                </div>

                {/* Map iframe */}
                <div className="rounded-2xl border border-zinc-800/50 overflow-hidden shadow-2xl h-[300px] bg-[#121212]">
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1690.5865797976287!2d35.938533767848526!3d31.95223450750081!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x151ca07139c70a21%3A0xc5b2f8903093b109!2sRoman%20Theater!5e1!3m2!1sen!2sjo!4v1745550350991!5m2!1sen!2sjo"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    allowFullScreen={true}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    title="Roman Theater Location"
                  ></iframe>
                </div>
              </div>
            </div>
          </div>
        </section>
        ) : (
          <section className="relative border-t border-zinc-900 bg-[#050505] px-6 py-24 text-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(230,43,30,0.13),transparent_34%)]" />
            <div className="relative mx-auto max-w-4xl rounded-[2rem] border border-white/10 bg-white/[0.03] px-8 py-14 text-center shadow-2xl backdrop-blur-sm sm:px-14">
              <FiMapPin className="mx-auto h-9 w-9 text-ted-red" />
              <p className="mt-5 text-xs font-black uppercase tracking-[0.24em] text-red-300">TEDxAmman {conferenceYear} Venue</p>
              <h2 className="mt-4 text-4xl font-black sm:text-6xl">{venueLabel}</h2>
              <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
                {venuePublished
                  ? 'The venue has been confirmed. Seating, arrival, parking, and accessibility information will appear here when the conference floor plan is finalized.'
                  : 'The venue and seating plan have not been announced. The admin team can publish them centrally once every detail is confirmed.'}
              </p>
              {venuePublished && settings.venueUrl && (
                <a
                  href={settings.venueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-9 inline-flex items-center gap-2 rounded-full bg-ted-red px-7 py-3 font-black text-white transition-colors hover:bg-red-700"
                >
                  Open Official Location ↗
                </a>
              )}
            </div>
          </section>
        )}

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
                  <li className="flex gap-3 leading-relaxed"><FiCheck className="text-ted-red shrink-0 mt-0.5 stroke-[3]" /> <span className="text-gray-300">🎸 Special musical show by AutoStrad Band</span></li>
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
                    <li className="flex gap-3 leading-relaxed"><span className="text-gray-300">• Special musical show by Autostrad Band</span></li>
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

        {/* ─── Autostrad Highlight ─── */}
        <section className="py-16 bg-gradient-to-b from-[#0a0a0a] to-[#120505]">
          <div className="max-w-5xl mx-auto px-6">
            <motion.div
              whileHover={{ scale: 1.01 }}
              className="bg-gradient-to-b from-[#1a0f1d] to-[#2c1325] border border-ted-red/20 rounded-3xl p-10 md:p-16 text-center shadow-2xl overflow-hidden relative"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-ted-red to-transparent"></div>
              <div className="relative z-10">
                <div className="text-5xl mb-6">🎸 🎧</div>
                <h2 className="text-3xl md:text-5xl font-bold text-white mb-6 tracking-tight">
                  Special Musical Show
                </h2>
                <p className="text-base md:text-lg text-gray-300 max-w-3xl mx-auto leading-relaxed font-light mb-8">
                  Experience the electrifying performance by Jordan's most beloved <strong className="text-white">Autostrad Band</strong>, as they take the TEDxAmman stage for a special musical show that will make this historic night unforgettable. Plus, a special DJ performance to carry the energy from sunset to the grand finale.
                </p>

                <div className="flex flex-col sm:flex-row justify-center gap-6">
                  <div className="bg-black/30 backdrop-blur-sm px-6 py-4 rounded-xl border border-white/5 text-sm font-semibold text-red-100 uppercase tracking-widest">
                    Autostrad Band
                  </div>
                  <div className="bg-black/30 backdrop-blur-sm px-6 py-4 rounded-xl border border-white/5 text-sm font-semibold text-red-100 uppercase tracking-widest">
                    Special DJ Performance
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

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
        <section id="terms" className="py-24 bg-[#050505] border-t border-zinc-900">
          <div className="max-w-4xl mx-auto px-6">
            <h2 className="text-3xl font-bold text-white mb-2">Terms & Conditions</h2>
            <p className="text-gray-400 text-sm mb-10">The holder of this ticket abides by the terms below when issuing, using, or attempting to use the ticket. Please read carefully before completing your reservation.</p>

            <div className="space-y-8">
              <div>
                <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-4 border-b border-ted-red/20 pb-2">General</h3>
                <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300 leading-relaxed marker:text-zinc-600">
                  <li>Age limit: 12+.</li>
                  <li>Ticket resale is strictly prohibited.</li>
                  <li>Tickets are non-cancellable, refundable, or switched.</li>
                  <li>The organizer accepts no liability for injury, illness, death, or loss/damage to personal effects arising from or in connection with the event.</li>
                  <li>Ticket holders are responsible for confirming event date, time, location, and age restriction.</li>
                  <li>Early arrival is recommended; late entry may be refused without compensation.</li>
                  <li>All attendees and belongings are subject to search; prohibited/dangerous items will be confiscated.</li>
                  <li>No professional cameras or video recorders.</li>
                  <li>By attending, you consent to photo/audio/video recording for media use.</li>
                  <li>Only purchase through our official site; we are not responsible for duplicates or fraud.</li>
                  <li>The event may be filmed/recorded; purchasing a ticket confirms consent as part of the audience.</li>
                  <li>No animals or pets allowed.</li>
                  <li>By booking this ticket, you acknowledge and accept the TEDxAmman website Terms & Conditions.</li>
                </ul>
              </div>

              <div>
                <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-4 border-b border-ted-red/20 pb-2">Entry Policy</h3>
                <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300 leading-relaxed marker:text-zinc-600">
                  <li>Organizers may refuse entry or eject any person whose behavior affects others' enjoyment, breaches peace, or refuses security checks.</li>
                  <li>No re-entry for security reasons.</li>
                  <li>Each barcode admits one entry per scan; unauthorized duplication may prevent admittance.</li>
                  <li>Wristbands provided at entry must be worn at all times; removal may result in ejection without compensation.</li>
                </ul>
              </div>

              <div>
                <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-4 border-b border-ted-red/20 pb-2">Security</h3>
                <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300 leading-relaxed marker:text-zinc-600">
                  <li>Body and bag searches are a condition of entry.</li>
                  <li>Prohibited items include (not limited to): illegal substances, weapons, sharp tools, flammables, laser pens, large bags, glass, outside food/drinks, professional cameras, drones.</li>
                </ul>
              </div>

              <div className="pt-6 border-t border-zinc-800">
                <p className="text-gray-400 text-sm"><strong>Event Organizer:</strong> TEDxAmman</p>
                <p className="text-gray-400 text-sm"><strong>Info & general inquiries:</strong> WhatsApp +962 79 589 3434</p>
                <p className="text-gray-400 text-sm"><strong>Technical & ticketing:</strong> +962 79 589 3434</p>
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#121212] border border-zinc-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-[#1a1a1a] flex-shrink-0">
                <div>
                  <h3 className="text-xl font-bold text-white mb-1">Checkout</h3>
                  <div className="flex items-center gap-3">
                    <p className="text-ted-red text-sm font-semibold">{purchasingTicket.name} - {purchasingTicket.priceStr}</p>
                    <button
                      type="button"
                      onClick={() => setShowMapModal(true)}
                      className="text-[10px] uppercase tracking-widest bg-zinc-800 text-gray-300 hover:text-white hover:bg-zinc-700 px-2 py-1 rounded transition-colors flex items-center gap-1"
                    >
                      <FiMap /> View Map
                    </button>
                  </div>
                </div>
                <button onClick={resetModal} className="text-gray-400 hover:text-white">
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto flex-grow hide-scrollbar">
                {purchaseSuccess ? (
                  <div className="text-center py-8">
                    {purchasePaymentStatus !== 'PAID' ? (
                      <>
                        <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                          ⏳
                        </div>
                        <h4 className="text-2xl font-bold text-white mb-2">Order Placed!</h4>
                        <p className="text-gray-400 mb-3">
                          Your order has been recorded and is awaiting secure payment reconciliation.
                        </p>
                        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 text-left">
                          <p className="text-sm text-amber-200 mb-2"><strong>📧 Confirmation email sent</strong> with your order details.</p>
                          <p className="text-xs text-gray-400">For your security, QR tickets are generated and sent <strong className="text-white">only after</strong> payment is received and verified by the TEDxAmman ticketing team.</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="w-16 h-16 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                          <FiCheck />
                        </div>
                        <h4 className="text-2xl font-bold text-white mb-2">Tickets Confirmed!</h4>
                        <p className="text-gray-400 mb-6">Your tickets have been successfully generated and sent to {sendMethod === 'buyer' ? 'your email' : 'each attendee\'s email'}. Please check the inbox.</p>
                      </>
                    )}
                    <button
                      onClick={resetModal}
                      className="w-full py-3 bg-white text-black font-bold rounded-xl hover:bg-gray-200 transition-colors"
                    >
                      Close
                    </button>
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
                        <button onClick={() => setPaymentError(null)} className="text-red-400 hover:text-red-200 transition-colors text-xs font-bold">✕</button>
                      </div>
                    )}
                    {isInitializingPayment ? (
                      <div className="flex flex-col items-center gap-4 py-12 text-gray-400">
                        <div className="w-8 h-8 border-4 border-ted-red border-t-transparent rounded-full animate-spin"></div>
                        <p>Connecting to Secure Gateway...</p>
                      </div>
                    ) : (
                      <div className="w-full max-w-md min-h-[400px]">
                        <div id="baelab-payment-form" className="w-full h-full bg-white rounded-lg p-2"></div>
                      </div>
                    )}
                    <button
                      onClick={() => setShowPaymentForm(false)}
                      disabled={isSubmitting}
                      className="mt-6 text-sm text-gray-500 hover:text-white"
                    >
                      Cancel and Return
                    </button>
                  </div>
                ) : (
                  <form id="checkout-form" onSubmit={handlePurchaseSubmit} className="space-y-8">

                    {/* Payment Error Banner */}
                    {paymentError && (
                      <div className="p-4 bg-red-900/20 border border-red-800/50 rounded-xl flex items-start gap-3 animate-fade-in">
                        <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-red-300">Payment Error</p>
                          <p className="text-xs text-red-200/70 mt-1">{paymentError}</p>
                        </div>
                        <button type="button" onClick={() => setPaymentError(null)} className="text-red-400 hover:text-red-200 transition-colors text-xs font-bold">✕</button>
                      </div>
                    )}

                    {/* Quantity Selector */}
                    <div className="bg-[#1a1a1a] p-4 rounded-xl border border-zinc-800 flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white">Number of Tickets</h4>
                        <p className="text-xs text-gray-500">Select how many tickets you need</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center hover:bg-ted-red transition-colors"
                        >
                          <FiMinus />
                        </button>
                        <span className="text-xl font-bold text-white w-6 text-center">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity(Math.min(10, quantity + 1))}
                          className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center hover:bg-ted-red transition-colors"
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
                        <div key={index} className="bg-[#151515] p-5 pt-8 rounded-xl border border-zinc-800 relative">
                          <div className="absolute -top-3 left-4 bg-ted-red text-white text-[10px] font-black px-3 py-1 rounded-md tracking-widest uppercase shadow-lg">
                            Attendee {index + 1}
                          </div>

                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Full Name</label>
                              <input required type="text" value={attendee.fullName} onChange={e => updateAttendee(index, 'fullName', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter full name" />
                            </div>
                            {(sendMethod === 'individual' || index === 0) && (
                              <div>
                                <label className="block text-xs text-gray-400 uppercase tracking-widest mb-1">
                                  {index === 0 ? 'Email (To receive QR code)' : 'Attendee Email (To receive their QR code)'}
                                </label>
                                <input required type="email" value={attendee.email} onChange={e => updateAttendee(index, 'email', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter email address" />
                              </div>
                            )}
                            <div>
                              <label className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Phone Number</label>
                              <input required type="tel" value={attendee.phoneNumber} onChange={e => updateAttendee(index, 'phoneNumber', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter phone number" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Age</label>
                                <input required type="number" min="12" value={attendee.age} onChange={e => updateAttendee(index, 'age', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition-colors" placeholder="Enter age" />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-400 uppercase tracking-widest mb-1">Sex</label>
                                <select value={attendee.sex} onChange={e => updateAttendee(index, 'sex', e.target.value)} className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-ted-red transition-colors">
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
                      <label className="block text-xs text-gray-400 uppercase tracking-widest mb-2">Have a Promo Code?</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={promoCodeInput}
                          onChange={e => { setPromoCodeInput(e.target.value); setPromoError(''); }}
                          placeholder="Enter code"
                          className="flex-grow bg-[#0a0a0a] border border-zinc-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-ted-red transition-colors uppercase"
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
                      {promoError && <p className="text-red-500 text-xs mt-2">{promoError}</p>}
                      {appliedPromo && <p className="text-green-500 text-xs mt-2">Promo code '{appliedPromo.code}' applied!</p>}
                    </div>

                    {/* Payment Method Selection */}
                    <div className="mb-6">
                      <label className="block text-xs text-gray-400 uppercase tracking-widest mb-3 font-bold">Select Payment Method</label>
                      <div className="grid grid-cols-1 gap-3 mb-3">

                        {/* Credit / Debit Card */}
                        <button type="button" onClick={() => setPaymentMethod('credit_card')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 group ${paymentMethod === 'credit_card' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'credit_card' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'credit_card' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2" strokeWidth="1.5" /><path d="M2 10h20" strokeWidth="1.5" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'credit_card' ? 'text-white' : 'text-gray-300'}`}>Credit / Debit Card</span>
                            <span className="text-[11px] text-gray-500">Visa, Mastercard - Powered by Bank al Etihad</span>
                          </div>
                          <div className={`flex gap-1.5 items-center ${paymentMethod === 'credit_card' ? 'opacity-100' : 'opacity-40'}`}>
                            <span className="text-xs bg-zinc-800 px-1.5 py-0.5 rounded font-bold text-gray-300">VISA</span>
                            <span className="text-xs bg-zinc-800 px-1.5 py-0.5 rounded font-bold text-gray-300">MC</span>
                          </div>
                          {paymentMethod === 'credit_card' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* Apple / Google Pay */}
                        <button type="button" onClick={() => setPaymentMethod('apple_pay')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'apple_pay' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'apple_pay' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'apple_pay' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'apple_pay' ? 'text-white' : 'text-gray-300'}`}>Apple Pay / Google Pay</span>
                            <span className="text-[11px] text-gray-500">Quick mobile checkout</span>
                          </div>
                          {paymentMethod === 'apple_pay' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* CliQ */}
                        <button type="button" onClick={() => setPaymentMethod('cliq')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'cliq' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'cliq' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'cliq' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'cliq' ? 'text-white' : 'text-gray-300'}`}>CliQ Instant Transfer</span>
                            <span className="text-[11px] text-gray-500">Send payment request to your bank alias</span>
                          </div>
                          {paymentMethod === 'cliq' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* Bank al Etihad Direct */}
                        <button type="button" onClick={() => setPaymentMethod('etihad')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'etihad' ? 'bg-ted-red/10 border-ted-red shadow-lg shadow-ted-red/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 transition-colors ${paymentMethod === 'etihad' ? 'bg-ted-red/20' : 'bg-zinc-800/50'}`}>
                            <svg className={`w-6 h-6 ${paymentMethod === 'etihad' ? 'text-ted-red' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                          </div>
                          <div className="text-left flex-1">
                            <span className={`font-bold text-sm block ${paymentMethod === 'etihad' ? 'text-white' : 'text-gray-300'}`}>Bank al Etihad Transfer</span>
                            <span className="text-[11px] text-gray-500">Internal QR code transfer</span>
                          </div>
                          {paymentMethod === 'etihad' && <span aria-hidden="true" className="text-ted-red font-bold shrink-0">✓</span>}
                        </button>

                        {/* Cash on Delivery */}
                        <button type="button" onClick={() => setPaymentMethod('cash_on_delivery')} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition-all duration-200 ${paymentMethod === 'cash_on_delivery' ? 'bg-amber-500/10 border-amber-500 shadow-lg shadow-amber-500/10' : 'bg-[#0a0a0a] border-zinc-800 hover:border-zinc-600'}`}>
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
                          <label className="block text-xs text-gray-400 mb-2 font-bold uppercase tracking-wider">CliQ Alias</label>
                          <input
                            type="text"
                            value={cliqAlias}
                            onChange={(e) => setCliqAlias(e.target.value)}
                            placeholder="e.g. AHMAD123"
                            className="w-full bg-[#1a1a1a] border border-zinc-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-ted-red transition-colors"
                            required
                          />
                          <p className="text-[10px] text-gray-500 mt-2">Your bank will send you a payment request to this alias.</p>
                        </div>
                      )}

                      {/* Cash on Delivery - Address Input */}
                      {paymentMethod === 'cash_on_delivery' && (
                        <div className="bg-[#0a0a0a] p-4 rounded-xl border border-amber-500/30 mb-4 animate-fade-in">
                          <div className="flex items-center gap-2 mb-3">
                            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                            <span className="text-xs text-amber-300 font-bold">Ticket will not be issued until payment is confirmed</span>
                          </div>
                          <label className="block text-xs text-gray-400 mb-2 font-bold uppercase tracking-wider">Full Delivery Address *</label>
                          <textarea
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Enter your full address: Street name, Building number, Floor, Area/District, City, Jordan"
                            rows={3}
                            className="w-full bg-[#1a1a1a] border border-zinc-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-amber-500 transition-colors resize-none"
                            required
                            minLength={15}
                          />
                          <p className="text-[10px] text-gray-500 mt-2">A delivery fee of <span className="text-amber-400 font-bold">3.500 JOD</span> will be added. You will receive a confirmation email with your pending order details. Tickets will only be sent after payment is received.</p>
                        </div>
                      )}
                    </div>

                    {/* Detailed Cost Calculation */}
                    <div className="bg-[#0a0a0a] rounded-lg p-5 mb-6 border border-zinc-800 space-y-3">
                      <h4 className="text-white font-bold mb-2 uppercase tracking-widest text-xs border-b border-zinc-800 pb-2">Order Summary</h4>

                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">Total Amount ({quantity} x {purchasingTicket.price.toFixed(2)})</span>
                        <span className="text-white font-medium">{(purchasingTicket.price * quantity).toFixed(2)} JOD</span>
                      </div>

                      {appliedPromo && (() => {
                        const base = purchasingTicket.price * quantity;
                        const discount = appliedPromo.type === 'percentage'
                          ? base * (appliedPromo.value / 100)
                          : appliedPromo.value;
                        return (
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-ted-red">Discount ({appliedPromo.code})</span>
                            <span className="text-ted-red font-medium">- {Math.min(discount, base).toFixed(2)} JOD</span>
                          </div>
                        );
                      })()}

                      <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">{paymentMethod === 'cash_on_delivery' ? 'Delivery Fee' : <>Online Fees {paymentMethod === 'cliq' && <span className="text-[10px] text-gray-600 ml-1">(inc. CliQ fee)</span>}</>}</span>
                        <span className="text-gray-400 font-medium">+ {calculateServiceCharge(purchasingTicket.price * quantity, paymentMethod).toFixed(3)} JOD</span>
                      </div>

                      <div className="border-t border-zinc-800 my-2 pt-3 flex justify-between items-center">
                        <span className="text-gray-200 font-bold uppercase tracking-widest text-sm">Total Net Cost</span>
                        <span className="text-2xl font-black text-white">
                          {netTotalDisplay.toFixed(2)} JOD
                        </span>
                      </div>
                    </div>

                  </form>
                )}
              </div>

              {/* Modal Footer (Fixed at bottom) */}
              {!purchaseSuccess && (
                <div className="p-6 border-t border-zinc-800 bg-[#1a1a1a] flex-shrink-0">

                  {/* Terms Agreement */}
                  <div className="flex items-start gap-3 mb-6">
                    <input
                      type="checkbox"
                      id="terms"
                      required
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-gray-300 text-ted-red focus:ring-ted-red"
                    />
                    <label htmlFor="terms" className="text-xs text-gray-400 leading-relaxed cursor-pointer">
                      I agree to the <button type="button" onClick={() => setShowTermsModal(true)} className="text-ted-red underline hover:text-red-400">TEDxAmman Terms & Conditions</button>, including the entry policy, security search consent, and age limits. I understand tickets are non-refundable.
                    </label>
                  </div>

                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmitting || !agreedToTerms}
                    className={`w-full py-4 font-bold rounded-xl uppercase tracking-widest transition-all ${isSubmitting || !agreedToTerms
                      ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                      : 'bg-ted-red text-white hover:bg-red-700 shadow-lg hover:shadow-red-900/50'
                      }`}
                  >
                    {isSubmitting ? 'Processing Payment...' : `Proceed to Payment (${netTotalDisplay.toFixed(2)} JOD)`}
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* Terms & Conditions Inner Modal */}
        {showTermsModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#121212] border border-zinc-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-[#1a1a1a] flex-shrink-0">
                <h3 className="text-xl font-bold text-white">TEDxAmman Terms & Conditions</h3>
                <button onClick={() => setShowTermsModal(false)} className="text-gray-400 hover:text-white">✕</button>
              </div>
              <div className="p-6 overflow-y-auto flex-grow hide-scrollbar space-y-6">
                <div>
                  <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-3">General</h3>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
                    <li>Age limit: 12+.</li>
                    <li>Ticket resale is strictly prohibited.</li>
                    <li>Tickets are non-cancellable, refundable, or switched.</li>
                    <li>The organizer accepts no liability for injury, illness, death, or loss/damage to personal effects.</li>
                    <li>Ticket holders are responsible for confirming event date, time, location, and age restriction.</li>
                    <li>Early arrival is recommended; late entry may be refused without compensation.</li>
                    <li>By attending, you consent to photo/audio/video recording for media use.</li>
                    <li>The event may be filmed/recorded; purchasing a ticket confirms consent as part of the audience.</li>
                    <li>No animals or pets allowed.</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-3">Entry Policy</h3>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
                    <li>Organizers may refuse entry or eject any person whose behavior affects others' enjoyment.</li>
                    <li>No re-entry for security reasons.</li>
                    <li>Each barcode admits one entry per scan.</li>
                    <li>Wristbands provided at entry must be worn at all times.</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-3">Security</h3>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
                    <li>Body and bag searches are a condition of entry.</li>
                    <li>Prohibited items include: illegal substances, weapons, sharp tools, flammables, laser pens, large bags, glass, outside food/drinks, professional cameras, drones.</li>
                  </ul>
                </div>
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
          </div>
        )}

        {/* Seating Map Fullscreen Modal */}
        {showMapModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-md" onClick={() => setShowMapModal(false)}>
            <button
              className="absolute top-6 right-6 text-white/50 hover:text-white bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors z-10"
              onClick={(e) => { e.stopPropagation(); setShowMapModal(false); }}
            >
              <FiX size={24} />
            </button>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-5xl bg-white rounded-2xl overflow-hidden relative"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-zinc-900 p-4 border-b border-zinc-800 flex justify-between items-center">
                <h3 className="text-white font-bold uppercase tracking-widest text-sm flex items-center gap-2">
                  <FiMap className="text-ted-red" /> Roman Theater Seating Map
                </h3>
              </div>
              <div className="p-4 md:p-8 bg-zinc-100 flex items-center justify-center overflow-auto max-h-[80vh]">
                <img
                  src={seatingMapImg}
                  alt="Roman Theater Seating Map Fullscreen"
                  className="max-w-full h-auto object-contain cursor-zoom-out drop-shadow-2xl"
                  onClick={() => setShowMapModal(false)}
                />
              </div>
            </motion.div>
          </div>
        )}

      </div>
    </>
  );

}
