import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiMail, FiMapPin, FiSend, FiExternalLink, FiMaximize2 } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { HiSparkles } from 'react-icons/hi';
import romanTheater from '../assets/RomanTheater.jpg?optimized';
import { SEO } from '../components/SEO';
import { useSiteSettings, getConferenceYear, formatConferenceDate } from '../context/SiteSettingsContext';
import { fetchNetlifyFunction } from '../utils/api';
import { generateResponse, ExtendedChatbotResponse, QuickAction } from '../utils/chatbotUtils';
import { Message } from '../types/chat';

interface EnhancedMessage extends Message {
  quickActions?: QuickAction[];
}

// ─── Shared chat helpers (mirrors Chatbot.tsx) ────────────────────────────────

const isSafeChatUrl = (value: string) => {
  try {
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    return new URL(value).protocol === 'https:' || new URL(value).protocol === 'mailto:';
  } catch { return false; }
};

const PAGE_DISPLAY_NAMES: Record<string, string> = {
  '/past-talks': 'Past Talks', '/nominate': 'Nominate Speaker', '/speakers': '2027 Speakers',
  '/ourteam': 'Our Team', '/about': 'About TEDxAmman', '/schedule': 'Schedule',
  '/tickets': 'Tickets', '/sponsors': 'Sponsorship', '/contact': 'Waitlist & Questions',
  '/location': 'Location & Venue', '/join-team': 'Join 2027 Team', '/gathering': 'VIP Gathering',
  '/faq': 'FAQ', '/legal': 'Legal & Privacy', '/publishtalk': 'Publish Talk',
  '/deadsea': 'Dead Sea Trip', '/theme': 'Theme', '/legacy': 'Legacy 2025',
  '/media': 'Press & Media', '/invite': 'VIP Invitation', '/ai-agent': 'AI Concierge',
};

const getPageLabel = (href: string, rawText?: string): string => {
  const n = href.toLowerCase().replace(/\/$/, '');
  if (PAGE_DISPLAY_NAMES[n]) return PAGE_DISPLAY_NAMES[n];
  if (rawText && !rawText.startsWith('/')) return rawText;
  return n.replace(/^\//, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
};

const KNOWN_SITE_PATHS = [
  'past-talks','nominate','speakers','about','schedule','tickets','sponsors',
  'contact','location','join-team','gathering','faq','legal','ourteam',
  'publishtalk','deadsea','theme','legacy','media','invite','ai-agent',
];

const renderChatNode = (node: ChildNode, key: string): React.ReactNode => {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;
  const el = node as HTMLElement;
  const ch = Array.from(el.childNodes).map((c, i) => renderChatNode(c, `${key}-${i}`));
  switch (el.tagName.toLowerCase()) {
    case 'br': return <br key={key} />;
    case 'strong': return <strong key={key} className="font-bold">{ch}</strong>;
    case 'ul': return <ul key={key} className="list-disc pl-4 space-y-1 my-1">{ch}</ul>;
    case 'li': return <li key={key}>{ch}</li>;
    case 'a': {
      const href = el.getAttribute('href') || '';
      if (!isSafeChatUrl(href)) return <span key={key}>{ch}</span>;
      const ext = href.startsWith('https://') || href.startsWith('mailto:');
      if (href.startsWith('/')) {
        const label = getPageLabel(href, typeof ch === 'string' ? ch : el.textContent || '');
        return (
          <Link key={key} to={href} className="inline-flex items-center gap-1 px-2.5 py-0.5 my-0.5 mx-0.5 rounded-lg bg-ted-red hover:bg-red-700 text-white font-bold text-xs transition-all hover:scale-105 align-middle">
            <span>{label}</span><FiExternalLink className="w-2.5 h-2.5 opacity-80" />
          </Link>
        );
      }
      return <a key={key} href={href} target={ext ? '_blank' : undefined} rel={ext ? 'noopener noreferrer' : undefined} className="font-semibold text-ted-red hover:underline inline-flex items-center gap-0.5">{ch}{ext && <FiExternalLink className="w-2.5 h-2.5 opacity-70" />}</a>;
    }
    case 'code': {
      const text = el.textContent?.trim() || '';
      if (text.startsWith('/')) {
        const label = PAGE_DISPLAY_NAMES[text] || text;
        return <Link key={key} to={text} className="inline-flex items-center gap-1 px-2.5 py-0.5 my-0.5 mx-0.5 rounded-lg bg-ted-red hover:bg-red-700 text-white font-bold text-xs transition-all hover:scale-105 align-middle"><span>{label}</span><FiExternalLink className="w-2.5 h-2.5 opacity-80" /></Link>;
      }
      return <code key={key} className="px-1.5 py-0.5 rounded bg-gray-100 text-xs font-mono">{ch}</code>;
    }
    default: return <span key={key}>{ch}</span>;
  }
};

const formatMarkdownToHtml = (text: string): string => {
  if (!text) return '';
  let f = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  f = f.replace(/`(\/[a-zA-Z0-9_-]+)`/g, (_, p) => `<a href="${p}">${PAGE_DISPLAY_NAMES[p] || p}</a>`);
  const pr = new RegExp(`(?<=[\\s(]|^)(\\/(${KNOWN_SITE_PATHS.join('|')}))(?=[\\s.,!?;:)]|$)`, 'g');
  f = f.replace(pr, (_, p) => `<a href="${p}">${PAGE_DISPLAY_NAMES[p] || p}</a>`);
  f = f.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
  const lines = f.split('\n'); let inList = false; const out: string[] = [];
  for (const line of lines) {
    const bm = line.match(/^(\s*)[*-]\s+(.+)$/);
    if (bm) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${bm[2]}</li>`); }
    else { if (inList) { out.push('</ul>'); inList = false; } out.push(line); }
  }
  if (inList) out.push('</ul>');
  return out.join('\n').replace(/\n\n+/g, '<br/><br/>').replace(/(?<!(<\/ul>|<\/li>|<ul>))\n(?!(<ul>|<li>|<\/ul>))/g, '<br/>');
};

const BotMsgContent = ({ content }: { content: string }) => {
  const doc = new DOMParser().parseFromString(formatMarkdownToHtml(content), 'text/html');
  return <>{Array.from(doc.body.childNodes).map((n, i) => renderChatNode(n, String(i)))}</>;
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Contact() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);

  // Waitlist
  const [waitEmail, setWaitEmail] = useState('');
  const [waitStatus, setWaitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  // Contact form
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  // AI chat
  const [messages, setMessages] = useState<EnhancedMessage[]>([{
    id: '1', type: 'bot', timestamp: new Date(),
    content: "Hi! I'm **Nashmi**, the TEDxAmman AI Agent.<br/><br/>Ask me anything about TEDxAmman 2027 and I'll help.",
    quickActions: [
      { label: '🎤 Speakers', onClickPrompt: 'Who are the speakers at TEDxAmman 2027?' },
      { label: '🎟️ Tickets', onClickPrompt: 'How can I get tickets for TEDxAmman 2027?' },
      { label: '🚀 Join the team', onClickPrompt: 'How can I join the TEDxAmman 2027 organizing team?' },
      { label: '📍 Venue', onClickPrompt: 'Where is TEDxAmman 2027 taking place?' },
      { label: '🤝 Sponsorship', onClickPrompt: 'What are the sponsorship opportunities?' },
    ],
  }]);
  const [aiInput, setAiInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasSentMessage = useRef(false);

  useEffect(() => {
    if (hasSentMessage.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  const handleWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (waitStatus === 'submitting') return;
    setWaitStatus('submitting');
    try {
      const res = await fetchNetlifyFunction('newsletter-subscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: waitEmail }),
      });
      if (!res.ok) throw new Error();
      setWaitStatus('success');
    } catch { setWaitStatus('error'); }
  };

  const handleContact = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (formStatus === 'submitting') return;
    setFormStatus('submitting');
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await fetchNetlifyFunction('contact-message', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fd.get('name') as string, email: fd.get('email') as string,
          subject: (fd.get('contact-subject') || '') as string, message: fd.get('message') as string,
        }),
      });
      if (!res.ok) throw new Error();
      setFormStatus('success');
      form.reset();
      setTimeout(() => setFormStatus('idle'), 6000);
    } catch { setFormStatus('error'); }
  };

  const handleAiSend = async (text: string) => {
    const t = text.trim();
    if (!t || isTyping) return;
    hasSentMessage.current = true;
    setMessages(prev => [...prev, { id: Date.now().toString(), type: 'user', content: t, timestamp: new Date() }]);
    setAiInput('');
    setIsTyping(true);
    const history = messages.map(m => ({ role: m.type === 'user' ? 'user' : 'assistant', content: m.content }));
    let botContent = ''; let botQA: QuickAction[] | undefined;
    try {
      const res = await fetch('/.netlify/functions/ai-chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: t, history }),
      });
      const data = await res.json();
      if (data.success && data.reply) { botContent = data.reply; } else { throw new Error(); }
    } catch {
      const r: ExtendedChatbotResponse = generateResponse(t, {
        conferenceYear: getConferenceYear(settings), conferenceDateLabel: formatConferenceDate(settings),
        themeName: settings.themeName, themeDetails: settings.themeDetails,
        venueName: settings.venueName, ticketSalesStatus: settings.statusTicketSales,
      });
      botContent = r.content; botQA = r.quickActions;
    }
    setIsTyping(false);
    setMessages(prev => [...prev, { id: (Date.now()+1).toString(), type: 'bot', content: botContent, timestamp: new Date(), quickActions: botQA }]);
  };

  return (
    <>
      <SEO
        title="Waitlist & Questions - TEDxAmman 2027"
        description="Join the TEDxAmman 2027 waitlist, ask our AI agent questions, or send a message to our organizing team."
      />

      <div className="bg-white min-h-screen font-sans text-gray-900 pb-24 overflow-x-hidden">

        {/* ─── 1. Hero (matches About / Location exactly) ─── */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img src={romanTheater} alt="TEDxAmman Waitlist and Questions" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/50 to-black/90" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              Waitlist &amp; <span className="text-ted-red">Questions</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-lg md:text-2xl text-gray-300 font-light max-w-2xl leading-relaxed mb-10"
            >
              Join our exclusive waitlist, ask our AI agent anything about TEDxAmman, or reach out to our team directly.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-sm text-gray-200"
            >
              {settings.contactEmail && (
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="flex max-w-full items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10 hover:border-ted-red/50 hover:bg-black/50 transition-all duration-300"
                >
                  <FiMail className="text-ted-red w-4 h-4" />
                  <span className="break-all">{settings.contactEmail}</span>
                </a>
              )}
              {settings.socialWhatsapp && (
                <a
                  href={settings.socialWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10 hover:border-[#25D366]/50 hover:bg-black/50 transition-all duration-300"
                >
                  <FaWhatsapp className="text-[#25D366] w-4 h-4" />
                  <span>WhatsApp Us</span>
                </a>
              )}
              <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10">
                <FiMapPin className="text-ted-red w-4 h-4" />
                <span>{settings.venueName || 'Amman, Jordan'}</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── 2. Waitlist ─── */}
        <section id="waitlist" className="py-20 md:py-24 bg-white relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red to-transparent" />
          <div className="max-w-2xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <p className="text-ted-red font-bold text-sm tracking-widest uppercase mb-4">Waitlist</p>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
                Be the First to <span className="text-ted-red">Know</span>
              </h2>
              <p className="text-lg text-gray-600 mb-10 max-w-xl mx-auto">
                Speaker reveals, early ticket access and exclusive updates about TEDxAmman {conferenceYear} delivered straight to your inbox.
              </p>

              <AnimatePresence mode="wait">
                {waitStatus === 'success' ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="max-w-xl mx-auto bg-green-50 p-6 rounded-2xl border border-green-200 text-center"
                  >
                    <h3 className="text-xl font-bold text-green-800 mb-2">You're on the list!</h3>
                    <p className="text-green-600">Check your inbox for a welcome message from TEDxAmman.</p>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    onSubmit={handleWaitlist}
                    className="max-w-xl mx-auto bg-white p-2 rounded-2xl shadow-lg border border-gray-100 flex flex-col sm:flex-row focus-within:ring-2 focus-within:ring-ted-red/50 focus-within:border-ted-red transition-all"
                  >
                    <input
                      id="waitlist-email"
                      type="email"
                      value={waitEmail}
                      onChange={e => setWaitEmail(e.target.value)}
                      required
                      placeholder="Enter your email address"
                      disabled={waitStatus === 'submitting'}
                      className="flex-1 bg-transparent border-none focus:ring-0 px-6 py-4 text-gray-900 placeholder-gray-400 outline-none text-base"
                    />
                    <motion.button
                      whileHover={waitStatus !== 'submitting' ? { scale: 1.02 } : {}}
                      whileTap={waitStatus !== 'submitting' ? { scale: 0.98 } : {}}
                      type="submit"
                      disabled={waitStatus === 'submitting'}
                      className={`font-bold py-4 px-8 rounded-xl transition-colors whitespace-nowrap m-1 shadow-md text-white ${
                        waitStatus === 'submitting'
                          ? 'bg-gray-400 cursor-not-allowed shadow-none'
                          : 'bg-ted-red hover:bg-red-700 shadow-red-900/20'
                      }`}
                    >
                      {waitStatus === 'submitting' ? 'Joining...' : 'Join Waitlist'}
                    </motion.button>
                  </motion.form>
                )}
              </AnimatePresence>

              {waitStatus === 'error' && (
                <p className="mt-3 text-red-600 text-sm">
                  Something went wrong. Email us at{' '}
                  <a href="mailto:info@tedxamman.org" className="font-bold underline">info@tedxamman.org</a>
                </p>
              )}
              <p className="mt-6 text-sm text-gray-400">No spam, ever. Unsubscribe anytime.</p>
            </motion.div>
          </div>
        </section>

        {/* ─── 3. AI Agent ─── */}
        <section id="ai-section" className="py-20 md:py-24 bg-gray-50 relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent" />
          <div className="max-w-3xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-10"
            >
              <p className="text-ted-red font-bold text-sm tracking-widest uppercase mb-4 flex items-center justify-center gap-2">
                <HiSparkles className="w-4 h-4" /> AI Agent
              </p>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                Ask <span className="text-ted-red">Nashmi</span>
              </h2>
              <p className="text-lg text-gray-600 max-w-md mx-auto">
                Our AI knows everything about TEDxAmman {conferenceYear}. Type freely or pick a question.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

                {/* Header */}
                <div className="px-5 py-4 bg-gradient-to-r from-ted-black via-[#1c0808] to-ted-black border-b border-white/10 text-white flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ted-red to-orange-500 flex items-center justify-center border border-white/20">
                      <HiSparkles className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-white">Nashmi (TEDxAmman AI)</span>
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      </div>
                      <p className="text-xs text-gray-400">Verified 2027 Knowledge Base</p>
                    </div>
                  </div>
                  <Link
                    to="/ai-agent"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white text-xs font-semibold transition-all"
                    title="Open fullscreen AI Agent"
                  >
                    <FiMaximize2 className="w-3 h-3" /> Full Screen
                  </Link>
                </div>

                {/* Messages */}
                <div className="h-[380px] overflow-y-auto p-4 space-y-3.5 bg-gray-50">
                  {messages.map(msg => (
                    <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        msg.type === 'user'
                          ? 'bg-ted-red text-white rounded-tr-sm'
                          : 'bg-white text-gray-800 rounded-tl-sm border border-gray-100'
                      }`}>
                        <div>{msg.type === 'user' ? msg.content : <BotMsgContent content={msg.content} />}</div>
                        {msg.quickActions && msg.quickActions.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap gap-1.5">
                            {msg.quickActions.map((action, idx) => (
                              action.url ? (
                                <a key={idx} href={action.url} target={action.isExternal ? '_blank' : undefined} rel={action.isExternal ? 'noopener noreferrer' : undefined}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700 transition-colors">
                                  {action.label}<FiExternalLink className="w-2.5 h-2.5 opacity-60" />
                                </a>
                              ) : action.onClickPrompt ? (
                                <button key={idx} onClick={() => handleAiSend(action.onClickPrompt!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-semibold text-ted-red transition-colors">
                                  {action.label}
                                </button>
                              ) : null
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-gray-100 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                        <div className="flex gap-1 items-center h-4">
                          {[0,1,2].map(i => (
                            <motion.div key={i} animate={{ y: [0,-4,0] }} transition={{ duration: 0.5, repeat: Infinity, delay: i*0.12 }} className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <form onSubmit={e => { e.preventDefault(); handleAiSend(aiInput); }} className="p-3 bg-white border-t border-gray-200">
                  <div className="flex items-center gap-2">
                    <input
                      id="ai-chat-input"
                      type="text"
                      value={aiInput}
                      onChange={e => setAiInput(e.target.value)}
                      placeholder="Ask about speakers, tickets, venue, team..."
                      maxLength={500}
                      disabled={isTyping}
                      className="flex-1 px-4 py-2.5 text-sm bg-gray-100 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 placeholder-gray-400 transition-all"
                    />
                    <motion.button
                      whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      type="submit" disabled={!aiInput.trim() || isTyping} aria-label="Send message"
                      className="bg-ted-red hover:bg-red-700 disabled:opacity-40 text-white p-2.5 rounded-xl transition-colors shrink-0"
                    >
                      <FiSend size={15} />
                    </motion.button>
                  </div>
                </form>
              </div>

              <p className="mt-4 text-center text-sm text-gray-500">
                Want the full experience?{' '}
                <Link to="/ai-agent" className="text-ted-red font-semibold hover:underline">Open the AI Agent page</Link>
              </p>
            </motion.div>
          </div>
        </section>

        {/* ─── 4. Contact Info + Form ─── */}
        <section id="contact-section" className="py-20 md:py-24 bg-white relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red to-transparent" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-14"
            >
              <p className="text-ted-red font-bold text-sm tracking-widest uppercase mb-4">Contact</p>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                Get in <span className="text-ted-red">Touch</span>
              </h2>
              <p className="text-lg text-gray-600 max-w-xl mx-auto">
                Have a question or want to get involved? Choose the best way to reach us below.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 sm:gap-12 lg:gap-16">

              {/* Left */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 }}
                className="lg:col-span-5 flex flex-col pt-4 space-y-5"
              >
                {settings.contactEmail && (
                  <a href={`mailto:${settings.contactEmail}`} target="_blank" rel="noopener noreferrer"
                    className="group flex items-center gap-4 sm:gap-5 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_4px_20px_rgba(230,43,30,0.08)] transition-all duration-300">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 bg-red-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-ted-red group-hover:scale-110 transition-transform duration-300 border border-red-100">
                      <FiMail className="text-2xl" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 group-hover:text-ted-red transition-colors">Email Us</h3>
                      <p className="text-gray-500 text-sm mt-1 break-all">{settings.contactEmail}</p>
                    </div>
                  </a>
                )}

                {settings.socialWhatsapp && (
                  <a href={settings.socialWhatsapp} target="_blank" rel="noopener noreferrer"
                    className="group flex items-center gap-4 sm:gap-5 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 hover:border-[#25D366]/40 hover:shadow-[0_4px_20px_rgba(37,211,102,0.08)] transition-all duration-300">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 bg-green-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-[#25D366] group-hover:scale-110 transition-transform duration-300 border border-green-100">
                      <FaWhatsapp className="text-2xl" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 group-hover:text-[#25D366] transition-colors">WhatsApp</h3>
                      <p className="text-gray-500 text-sm mt-1">Message Us</p>
                    </div>
                  </a>
                )}

                <div className="flex items-center gap-4 sm:gap-5 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-blue-500 border border-blue-100">
                    <FiMapPin className="text-2xl" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">Location</h3>
                    <p className="text-gray-500 text-sm mt-1">{settings.venueName || 'Amman, Jordan'}</p>
                  </div>
                </div>
              </motion.div>

              {/* Right */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 }}
                className="lg:col-span-7"
              >
                <div className="bg-gray-50 rounded-xl p-5 sm:p-8 md:p-12 shadow-sm border border-gray-200 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-ted-red/5 blur-[100px] rounded-full pointer-events-none" />

                  <h2 className="text-2xl md:text-[1.75rem] font-bold text-gray-900 mb-8 relative z-10">Send us a Message</h2>

                  <form name="contact" method="POST" onSubmit={handleContact} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2 relative z-10">
                        <label htmlFor="contact-name" className="block text-sm font-bold text-gray-700">Full Name</label>
                        <input type="text" name="name" id="contact-name" required placeholder="Your full name" maxLength={100} autoComplete="name"
                          className="w-full px-5 py-3.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 shadow-sm" />
                      </div>
                      <div className="space-y-2 relative z-10">
                        <label htmlFor="contact-email-field" className="block text-sm font-bold text-gray-700">Email Address</label>
                        <input type="email" name="email" id="contact-email-field" required placeholder="you@example.com" maxLength={254} autoComplete="email"
                          className="w-full px-5 py-3.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 shadow-sm" />
                      </div>
                    </div>

                    <div className="space-y-2 relative z-10">
                      <label htmlFor="contact-subject" className="block text-sm font-bold text-gray-700">Subject</label>
                      <input type="text" name="contact-subject" id="contact-subject" maxLength={200} required placeholder="How can we help?"
                        className="w-full px-5 py-3.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 shadow-sm" />
                    </div>

                    <div className="space-y-2 relative z-10">
                      <label htmlFor="contact-message" className="block text-sm font-bold text-gray-700">Message</label>
                      <textarea name="message" id="contact-message" maxLength={5000} required rows={5} placeholder="Your message..."
                        className="w-full px-5 py-3.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 resize-y shadow-sm" />
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                      <button
                        type="submit"
                        disabled={formStatus === 'submitting'}
                        className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-white transition-all duration-300 shadow-[0_5px_15px_rgba(230,43,30,0.15)] hover:shadow-[0_8px_25px_rgba(230,43,30,0.25)] hover:-translate-y-0.5 ${
                          formStatus === 'submitting'
                            ? 'bg-gray-400 cursor-not-allowed shadow-none hover:shadow-none hover:translate-y-0'
                            : 'bg-ted-red hover:bg-red-700'
                        }`}
                      >
                        {formStatus === 'submitting' ? 'Sending...' : 'Send Message'}
                        {formStatus !== 'submitting' && (
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 -rotate-45 -mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                          </svg>
                        )}
                      </button>

                      {formStatus === 'success' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-green-600 font-medium flex items-center gap-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                          Message sent successfully!
                        </motion.div>
                      )}
                      {formStatus === 'error' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-600 font-medium flex flex-col gap-1 bg-red-50 rounded-xl px-4 py-3">
                          <div className="flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Failed to send. Please email us directly:
                          </div>
                          <a href={`mailto:${settings.contactEmail || 'info@tedxamman.org'}`} className="text-ted-red font-bold hover:underline ml-7">
                            {settings.contactEmail || 'info@tedxamman.org'}
                          </a>
                        </motion.div>
                      )}
                    </div>
                  </form>
                </div>
              </motion.div>

            </div>
          </div>
        </section>

        {/* ─── 5. Dark CTA (matches original Contact page) ─── */}
        <section className="py-16 sm:py-24 px-4 sm:px-6 bg-gradient-to-br from-[#0a0a0a] via-[#150303] to-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(230,43,30,0.12),transparent_70%)] pointer-events-none" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" />
          <div className="max-w-3xl mx-auto text-center relative z-10">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Partner with <span className="text-ted-red">TEDxAmman</span>
            </h2>
            <p className="text-gray-400 text-lg mb-8 max-w-xl mx-auto">
              Tell us about your organization and how you would like to contribute.
            </p>
            <a
              href={`mailto:${settings.contactEmail || 'info@tedxamman.org'}`}
              className="inline-flex items-center gap-2 px-10 py-4 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-lg tracking-wide transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.4)] hover:shadow-[0_16px_40px_rgba(230,43,30,0.5)] hover:-translate-y-1"
            >
              Email Us Now
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
            </a>
          </div>
        </section>

      </div>
    </>
  );
}
