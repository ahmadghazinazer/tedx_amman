import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiChevronDown } from 'react-icons/fi';
import romanTheater from '../assets/RomanTheater.jpg?optimized';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';

interface FAQItem {
  id: number;
  question: string;
  answer: string | React.ReactNode;
}

const FAQ = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const venueLabel = isPublishedSetting(settings.venueName) ? settings.venueName : 'a venue to be announced in Amman';

  const [openItems, setOpenItems] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const toggleItem = (id: number) => {
    setOpenItems(prev =>
      prev.includes(id)
        ? prev.filter(itemId => itemId !== id)
        : [...prev, id]
    );
  };

  const faqData: FAQItem[] = [
    {
      id: 1,
      question: "What is TEDxAmman?",
      answer: `TEDxAmman is an independently organized TEDx conference that brings original ideas and remarkable voices together in Amman. The ${conferenceYear} conference is planned for ${conferenceDateLabel} at ${venueLabel}.`
    },
    {
      id: 2,
      question: "What makes TEDxAmman unique?",
      answer: "TEDxAmman combines locally rooted ideas, rigorous speaker curation, high-quality stage production, and a community that connects Jordanian and regional voices with a global audience. Its 2025 conference was also one of the TEDx communities selected to host a TED Global Idea Search."
    },
    {
      id: 3,
      question: `What is the theme of TEDxAmman ${conferenceYear}?`,
      answer: settings.themeName.toLowerCase() === 'to be announced'
        ? settings.themeDetails
        : `${settings.themeName}. ${settings.themeDetails}`
    },
    {
      id: 4,
      question: `What is the schedule for TEDxAmman ${conferenceYear}?`,
      answer: `The TEDxAmman ${conferenceYear} programme and session times have not been announced. Once approved, the schedule will be published on the official Schedule page and reflected here.`
    },
    {
      id: 5,
      question: "How do I get tickets to attend?",
      answer: (
        <div className="space-y-4">
          <p className="font-bold">TEDxAmman {conferenceYear} ticket status</p>
          <p>
            {settings.statusTicketSales === 'OPEN'
              ? 'Ticket sales are open. Prices, availability, terms, and checkout are shown on the official ticket page.'
              : settings.statusTicketSales === 'WAITLIST'
                ? 'Ticket sales are currently operating through the waitlist.'
                : settings.statusTicketSales === 'SOLD_OUT'
                  ? 'Tickets are currently sold out.'
                  : 'Ticket sales have not opened. No 2027 ticket class or price should be treated as confirmed until it is published on the official ticket page.'}
          </p>
          <p>Conference date: {conferenceDateLabel}</p>
          <p>Venue: {venueLabel}</p>
          <p><a href="/tickets" className="text-ted-red hover:underline font-medium">Open the official TEDxAmman ticket page</a> for the current status.</p>
        </div>
      )
    },
    {
      id: 6,
      question: "What's included in the conference experience?",
      answer: "TEDxAmman is designed around original talks, thoughtful curation, creative stage production, and opportunities for the community to connect. The confirmed programme, guest experience, access details, and inclusions will be published before ticket sales open."
    },
    {
      id: 7,
      question: "Why is TEDxAmman important for the MENA region?",
      answer: "TEDxAmman provides a platform for MENA voices to reach audiences beyond the region. It elevates regional innovation, culture, and stories, and creates opportunities for thinkers to contribute to global conversations."
    },
    {
      id: 8,
      question: "How can I stay updated about the conference?",
      answer: "Subscribe to our newsletter through our website, follow us on social media (@TEDx_Amman), or contact us directly. We regularly share updates about speaker reveals, ticket launches, schedule details, and exclusive behind-the-scenes content. You can also join our waiting list to be among the first to know about important announcements."
    },
    {
      id: 9,
      question: "Where can I follow TEDxAmman online?",
      answer: (
        <p>You can follow TEDxAmman on various platforms: <br />
          <a href="/" className="text-ted-red hover:underline">Website</a> | {" "}
          <a href={settings.socialFacebook} target="_blank" rel="noreferrer" className="text-ted-red hover:underline">Facebook</a> | {" "}
          <a href={settings.socialInstagram} target="_blank" rel="noreferrer" className="text-ted-red hover:underline">Instagram</a> | {" "}
          <a href={settings.socialLinkedin} target="_blank" rel="noreferrer" className="text-ted-red hover:underline">LinkedIn</a> | {" "}
          <a href={settings.socialX} target="_blank" rel="noreferrer" className="text-ted-red hover:underline">X</a> | {" "}
          <a href={settings.socialYoutube} target="_blank" rel="noreferrer" className="text-ted-red hover:underline">YouTube</a>
        </p>
      )
    },
    {
      id: 10,
      question: "What was the TEDx Global Idea Search?",
      answer: (
        <div className="space-y-4">
          <p className="font-bold">A historic milestone for TEDxAmman and the MENA region!</p>
          <p>In 2025, TED partnered with 9 TEDx events on six continents to find the most remarkable undiscovered ideas that could change minds, lives, or even the world. We are incredibly proud that TEDxAmman was chosen as one of those 9 global locations.</p>

          <div>
            <p className="font-bold">The Process:</p>
            <p className="mb-2">Ten finalists were selected from across the region to give their talks onstage at a special session at TEDxAmman 2025. After the conference, the TED team chose one winner from our stage to give their talk at the flagship TED 2026 conference in Vancouver, Canada.</p>
          </div>

          <p className="font-medium italic">While the 2025 search has concluded, we continue to look for groundbreaking ideas. Stay tuned for future opportunities to take the stage!</p>
        </div>
      )
    },
    {
      id: 12,
      question: "What topics is TED looking for in speakers?",
      answer: "TED seeks fresh, original ideas with global impact: breakthrough innovations, untold cultural insights, cutting-edge research, compelling personal stories, or perspectives that can shift how people think about important issues. Ideas should resonate beyond local audiences and have the potential to inspire global conversations."
    },
    {
      id: 13,
      question: "What languages will be used at the conference?",
      answer: `The language mix and any interpretation services for TEDxAmman ${conferenceYear} will be confirmed with the official programme. No language ratio or translation service is currently being presented as final.`
    },
    {
      id: 14,
      question: "Is the conference accessible for people with disabilities?",
      answer: `Accessibility is part of venue and operations planning. Detailed step-free access, seating, and assistance information will be published once the ${conferenceYear} venue is finalized. For a specific requirement, contact ${settings.contactEmail}.`
    },
    {
      id: 15,
      question: "Who organizes TEDxAmman?",
      answer: "TEDxAmman is organized by a team led by Ahmad Al-Nazer (Managing Director & Founder) and Tareq Sarayji (Executive Director & Founder), both experienced TEDx organizers. The team has a strong track record, having led TEDxPSUT, TEDxLive, and other TEDx events in the region."
    },
    {
      id: 16,
      question: "How can I contact TEDxAmman?",
      answer: (
        <div className="space-y-1">
          <p>Use the official contact address configured by the TEDxAmman administration team:</p>
          <p><span className="font-semibold">General:</span> <a href={`mailto:${settings.contactEmail}`} className="text-ted-red hover:underline">{settings.contactEmail}</a></p>
          <p><span className="font-semibold">Sponsorship:</span> <a href="mailto:sponsorship@tedxamman.org" className="text-ted-red hover:underline">sponsorship@tedxamman.org</a></p>
        </div>
      )
    },
    {
      id: 17,
      question: "How can my company become a sponsor?",
      answer: "Contact sponsorship@tedxamman.org. The partnership team will share only the current, approved sponsorship options and deliverables for the 2027 conference."
    },
    {
      id: 18,
      question: "Is there accommodation available for out-of-town attendees?",
      answer: "Accommodation and transport recommendations will be published after the venue and conference operations plan are finalized."
    },
    {
      id: 19,
      question: "What is the dress code for TEDxAmman?",
      answer: "The recommended dress code is smart casual. Venue-specific weather and comfort guidance will be shared with registered attendees closer to the conference."
    },
    {
      id: 20,
      question: "How is a TEDx conference different from a TED Conference?",
      answer: (
        <div className="space-y-4">
          <p>The distinction between a TED Conference and a TEDx event is primarily in how they are organized. TED Conferences are run by TED directly.</p>
          <p>TEDx events are locally organized by passionate volunteers who obtain a license from TED to create an event tailored to their community. These events uphold the same spirit and format of TED, with the goal of sparking connection and conversation within the community. Organizers follow TED's rules and guidelines but have the freedom to shape the event's content and design.</p>
          <p>TEDx events are fully independent in their planning and production, which means that TEDx organizers do not receive assistance from TED in areas like speaker selection or ticket sales. Instead, they leverage the TEDx platform to inspire local engagement and Ideas Change Everything.</p>
          <p>You can learn more about TEDx events here: <a href="https://ted.com/about/programs-initiatives/tedx-program" target="_blank" rel="noreferrer" className="text-ted-red hover:underline">ted.com/about/programs-initiatives/tedx-program</a></p>
        </div>
      )
    }
  ];
  // Derived: filter by search query
  const filteredFaq = searchQuery.trim()
    ? faqData.filter(item =>
        item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (typeof item.answer === 'string' && item.answer.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : faqData;

  return (
    <>
      <SEO title="Frequently Asked Questions - TEDxAmman" description={`Find answers to common questions about TEDxAmman ${conferenceYear}. Tickets, venue, schedule, and everything you need to know.`} />
      <div className="bg-[#0a0a0a] font-sans text-white pb-24 overflow-x-hidden">

        {/* 1. Hero Section */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img
              src={romanTheater}
              alt="TEDxAmman FAQ"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/50 to-black/90" />
          </div>
          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex flex-row items-center gap-2 px-6 py-2 rounded-full bg-black/60 backdrop-blur-md border border-ted-red/50 text-white text-sm md:text-base font-semibold tracking-wide mb-6 shadow-2xl"
            >
              <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
              TEDxAmman {conferenceYear}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              Frequently Asked <span className="text-ted-red">Questions</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-lg md:text-2xl text-white font-light max-w-2xl leading-relaxed mb-10"
            >
              Everything you need to know about TEDxAmman {conferenceYear}.
            </motion.p>
          </div>
        </section>

        {/* 2. Section Header */}
        <section className="bg-white pt-24 pb-12 text-center px-6 relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red to-transparent" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-16 bg-ted-red/5 blur-2xl pointer-events-none" />
          <div className="inline-flex items-center gap-3 mb-5">
            <div className="w-16 h-px bg-gradient-to-r from-transparent to-ted-red" />
            <span className="text-ted-red text-xs font-black tracking-[0.25em] uppercase">Everything You Need to Know</span>
            <div className="w-16 h-px bg-gradient-to-l from-transparent to-ted-red" />
          </div>
          <h2 className="text-4xl md:text-5xl font-black text-gray-900 mb-3 tracking-tight">
            Common <span className="text-ted-red">Questions</span>
          </h2>
          <p className="text-gray-500 text-base max-w-xl mx-auto mb-8">
            Find answers to the most common questions about TEDxAmman {conferenceYear}
          </p>
          {/* ─── Search ─── */}
          <div className="relative max-w-lg mx-auto">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="search"
              id="faq-search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search questions..."
              aria-label="Search FAQ"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 placeholder-gray-400 shadow-sm transition-all"
            />
          </div>
        </section>

        {/* 3. FAQ Accordion */}
        <section className="bg-gray-50 max-w-full px-6 py-12 pb-24">
        <div className="max-w-4xl mx-auto space-y-3">
            {filteredFaq.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <svg className="w-12 h-12 mx-auto mb-4 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <p className="font-medium">No questions match <span className="text-gray-600">"{searchQuery}"</span></p>
                <button onClick={() => setSearchQuery('')} className="mt-3 text-ted-red text-sm hover:underline">Clear search</button>
              </div>
            )}
            {filteredFaq.map((item, idx) => {
              const isOpen = openItems.includes(item.id);
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.03, duration: 0.4 }}
                  className={`rounded-2xl border transition-all duration-300 overflow-hidden ${isOpen
                    ? 'bg-white border-ted-red/50 shadow-[0_8px_30px_rgba(230,43,30,0.10)]'
                    : 'bg-white border-gray-200 hover:border-ted-red/30 hover:shadow-[0_4px_16px_rgba(230,43,30,0.06)]'
                    }`}
                >
                  <button
                    onClick={() => toggleItem(item.id)}
                    className="w-full px-6 py-5 md:px-7 md:py-5 text-left flex items-center gap-4 focus:outline-none"
                  >
                    {/* Number badge */}
                    <span className={`flex-shrink-0 w-7 h-7 rounded-full text-[0.65rem] font-black flex items-center justify-center transition-all duration-300 ${isOpen ? 'bg-ted-red text-white' : 'bg-red-50 text-ted-red border border-red-100'
                      }`}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className={`flex-grow text-sm md:text-base font-semibold transition-colors leading-snug ${isOpen ? 'text-gray-900' : 'text-gray-700'
                      }`}>
                      {item.question}
                    </h3>
                    <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 ${isOpen ? 'bg-ted-red/10 text-ted-red' : 'bg-gray-100 text-gray-400'
                      }`}>
                      <FiChevronDown className={`text-sm transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key={`content-${item.id}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                      >
                        <div className="px-6 pb-6 md:px-7 md:pb-7 pt-0 text-gray-600 text-sm leading-relaxed pl-[4.25rem] border-t border-gray-100">
                          <div className="pt-4">{item.answer}</div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 4. CTA */}
        <section className="bg-gradient-to-br from-[#0a0a0a] via-[#150303] to-[#0a0a0a] py-20 px-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(230,43,30,0.18),transparent_65%)] pointer-events-none" />
          <div className="max-w-3xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              className="relative bg-white/[0.04] backdrop-blur-sm rounded-[2rem] p-10 md:p-14 text-center border border-white/10 overflow-hidden">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-40 bg-ted-red/8 blur-[60px] pointer-events-none rounded-full" />
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/50 to-transparent" />
              <div className="w-12 h-12 bg-ted-red/10 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-ted-red/20">
                <svg className="w-5 h-5 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-2xl md:text-3xl font-black text-white mb-3">Still have questions?</h3>
              <p className="text-gray-400 text-base mb-8 max-w-md mx-auto">
                Our team is here to help you with any inquiries about the event.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <a href="/contact"
                  className="px-8 py-3 bg-ted-red hover:bg-red-600 text-white rounded-full font-bold text-sm transition-colors duration-200 shadow-[0_0_20px_rgba(230,43,30,0.3)]">
                  Contact Us
                </a>
                <a href="https://api.whatsapp.com/send/?phone=96279492074" target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-8 py-3 bg-white/5 border border-white/15 hover:border-white/25 hover:bg-white/8 text-white rounded-full font-bold text-sm transition-all duration-200">
                  <svg viewBox="0 0 448 512" className="w-4 h-4 fill-[#25D366]"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" /></svg>
                  WhatsApp Support
                </a>
              </div>
            </motion.div>
          </div>
        </section>

      </div>
    </>
  );

};

export default FAQ;
