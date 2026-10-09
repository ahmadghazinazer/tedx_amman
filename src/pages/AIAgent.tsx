import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';
import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import Navbar from '../components/Navbar';
import './AIAgent.css';
import { getConferenceResponse, generateResponse, QuickAction } from '../utils/chatbotUtils';
import {
  FiSend,
  FiTrash2,
  FiCopy,
  FiCheck,
  FiExternalLink,
  FiVolume2,
  FiVolumeX,
  FiUser,
  FiX,
  FiAlertCircle
} from 'react-icons/fi';

import { FaWhatsapp } from 'react-icons/fa';

interface ChatMessage {
  id: string;
  type: 'user' | 'bot';
  content: string;
  timestamp: Date;
  quickActions?: QuickAction[];
  isThinking?: boolean;
}

const SUGGESTED_PROMPTS = [
  { title: 'Beyond Why', detail: 'The theme & three pillars', prompt: 'What is the TEDxAmman 2027 theme and its three pillars?' },
  { title: 'Plan your visit', detail: 'Date, venue & experience', prompt: 'When and where will TEDxAmman 2027 take place?' },
  { title: 'Tickets', detail: 'Attend the next chapter', prompt: 'How can I get tickets for TEDxAmman 2027?' },
  { title: 'Get involved', detail: 'Join the organizing team', prompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
  { title: 'Partnerships', detail: 'Support ideas that matter', prompt: 'What are the benefits of sponsoring TEDxAmman 2027, and can sponsors be speakers?' },
  { title: 'The 2025 edition', detail: 'Speakers, stories & talks', prompt: 'Where can I watch the 2025 talks from the Roman Theatre?' },
];
const cleanActionLabel = (label: string) => label.replace(/^[^\p{L}\p{N}]+/u, '');
const welcomeMessage = (): ChatMessage => ({
  id: 'welcome-1', type: 'bot',
  content: 'Hello, I’m **Nashmi**, your TEDxAmman companion. Ask me about **Beyond Why**, planning your visit or getting involved.',
  timestamp: new Date(),
});

const isSafeChatUrl = (value: string) => {
  try {
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    return new URL(value).protocol === 'https:' || new URL(value).protocol === 'mailto:';
  } catch {
    return false;
  }
};

const PAGE_DISPLAY_NAMES: Record<string, string> = {
  '/past-talks': 'Past Talks',
  '/nominate': 'Nominate Speaker',
  '/speakers': '2027 Potential Speakers',
  '/ourteam': 'Our Team',
  '/about': 'About TEDxAmman',
  '/schedule': 'Schedule',
  '/tickets': 'Tickets',
  '/sponsors': 'Sponsorship',
  '/contact': 'Contact Us',
  '/location': 'Location & Venue',
  '/join-team': 'Join 2027 Team',
  '/gathering': 'VIP Gathering',
  '/faq': 'FAQ',
  '/legal': 'Legal & Privacy',
  '/publishtalk': 'Publish Talk',
  '/deadsea': 'Dead Sea Trip',
  '/theme': 'Theme',
  '/legacy': 'TEDxAmman 2025',
  '/media': 'Press & Media',
  '/invite': 'VIP Invitation',
  '/ai-agent': 'Ask Nashmi',
};

const getPageLabel = (href: string, rawText?: string): string => {
  const normalized = href.toLowerCase().replace(/\/$/, '');
  if (PAGE_DISPLAY_NAMES[normalized]) return PAGE_DISPLAY_NAMES[normalized];
  if (rawText && !rawText.startsWith('/')) return rawText;
  return normalized.replace(/^\//, '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const renderChatNode = (node: ChildNode, key: string): ReactNode => {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;

  const element = node as HTMLElement;
  const children = Array.from(element.childNodes).map((child, index) =>
    renderChatNode(child, `${key}-${index}`)
  );

  switch (element.tagName.toLowerCase()) {
    case 'br':
      return <br key={key} />;
    case 'strong':
      return <strong key={key} className="font-bold text-white">{children}</strong>;
    case 'em':
      return <em key={key} className="italic text-gray-300">{children}</em>;
    case 'ul':
      return <ul key={key} className="list-disc pl-5 my-2 space-y-1.5 text-gray-300">{children}</ul>;
    case 'ol':
      return <ol key={key} className="list-decimal pl-5 my-2 space-y-1.5 text-gray-300">{children}</ol>;
    case 'li':
      return <li key={key} className="leading-relaxed">{children}</li>;
    case 'p':
      return <p key={key} className="my-1.5 leading-relaxed">{children}</p>;
    case 'a': {
      const href = element.getAttribute('href') || '';
      if (!isSafeChatUrl(href)) return <span key={key}>{children}</span>;
      const external = href.startsWith('https://') || href.startsWith('mailto:');
      const isButton = element.className?.includes('px-4') || href.includes('forms.gle');

      if (isButton) {
        return (
          <a
            key={key}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 my-2 rounded-xl bg-gradient-to-r from-[#e62b1e] to-[#ff4d3d] hover:from-[#c22418] hover:to-[#e62b1e] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-[0_4px_16px_rgba(230,43,30,0.3)] hover:shadow-[0_6px_22px_rgba(230,43,30,0.5)] hover:-translate-y-0.5"
          >
            {children}
            <FiExternalLink className="w-3.5 h-3.5" />
          </a>
        );
      }

      if (href.startsWith('/')) {
        const label = getPageLabel(href, typeof children === 'string' ? children : element.textContent || '');
        return (
          <Link
            key={key}
            to={href}
            className="inline-flex items-center gap-1.5 px-3 py-1 my-0.5 mx-1 rounded-xl bg-ted-red hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-ted-red/20 transition-all hover:scale-105 select-none align-middle"
          >
            <span>{label}</span>
            <FiExternalLink className="w-3 h-3 inline-block opacity-85" />
          </Link>
        );
      }

      return (
        <a
          key={key}
          href={href}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
          className="inline-flex items-center gap-1 font-semibold text-[#ff4438] hover:text-[#ff6b61] underline underline-offset-4 decoration-red-500/40 hover:decoration-red-500 transition-colors"
        >
          {children}
          {external && <FiExternalLink className="w-3 h-3 inline-block opacity-70" />}
        </a>
      );
    }
    case 'code': {
      const text = element.textContent?.trim() || '';
      if (text.startsWith('/')) {
        const label = getPageLabel(text, text);
        return (
          <Link
            key={key}
            to={text}
            className="inline-flex items-center gap-1.5 px-3 py-1 my-0.5 mx-1 rounded-xl bg-ted-red hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-ted-red/20 transition-all hover:scale-105 select-none align-middle"
          >
            <span>{label}</span>
            <FiExternalLink className="w-3 h-3 inline-block opacity-85" />
          </Link>
        );
      }
      return (
        <code key={key} className="px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-mono">
          {children}
        </code>
      );
    }
    default:
      return <span key={key}>{children}</span>;
  }
};

const KNOWN_SITE_PATHS = [
  'past-talks',
  'nominate',
  'speakers',
  'about',
  'schedule',
  'tickets',
  'sponsors',
  'contact',
  'location',
  'join-team',
  'gathering',
  'faq',
  'legal',
  'ourteam',
  'publishtalk',
  'deadsea',
  'theme',
  'legacy',
  'media',
  'invite',
  'ai-agent',
];

const formatMarkdownToHtml = (text: string): string => {
  if (!text) return '';

  // 1. Convert markdown links: [label](url) -> <a href="url">label</a>
  let formatted = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  // 2. Convert `code` paths like `/past-talks` into clickable links with readable labels
  formatted = formatted.replace(/`(\/[a-zA-Z0-9_-]+)`/g, (match, path) => {
    const label = PAGE_DISPLAY_NAMES[path] || path;
    return `<a href="${path}">${label}</a>`;
  });

  // 3. Convert bare recognized internal paths like /past-talks or /ourteam into clickable links with readable titles
  const pathRegex = new RegExp(`(?<=[\\s(]|^)(\\/(${KNOWN_SITE_PATHS.join('|')}))(?=[\\s.,!?;:)]|$)`, 'g');
  formatted = formatted.replace(pathRegex, (match, path) => {
    const label = PAGE_DISPLAY_NAMES[path] || path;
    return `<a href="${path}">${label}</a>`;
  });

  // 4. Bold & Italic
  formatted = formatted
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>');

  // 5. Convert markdown lists (* item or - item) into <ul><li>...</li></ul>
  const lines = formatted.split('\n');
  let inList = false;
  const processedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const bulletMatch = line.match(/^(\s*)[*-]\s+(.+)$/);
    if (bulletMatch) {
      if (!inList) {
        processedLines.push('<ul>');
        inList = true;
      }
      processedLines.push(`<li>${bulletMatch[2]}</li>`);
    } else {
      if (inList) {
        processedLines.push('</ul>');
        inList = false;
      }
      processedLines.push(line);
    }
  }
  if (inList) {
    processedLines.push('</ul>');
  }

  formatted = processedLines.join('\n');

  // 6. Handle paragraphs / line breaks outside lists
  formatted = formatted
    .replace(/\n\n+/g, '<br/><br/>')
    .replace(/(?<!(<\/ul>|<\/li>|<ul>))\n(?!(<ul>|<li>|<\/ul>))/g, '<br/>');

  return formatted;
};

const BotMessageRenderer = ({ content }: { content: string }) => {
  const htmlContent = formatMarkdownToHtml(content);
  const parsed = new DOMParser().parseFromString(htmlContent, 'text/html');
  return <>{Array.from(parsed.body.childNodes).map((node, i) => renderChatNode(node, String(i)))}</>;
};

const AIAgent = ({ embedded = false }: { embedded?: boolean }) => {
  const { settings } = useSiteSettings();
  const reduceMotion = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('tedx_ai_chat_history') || 'null');
      if (Array.isArray(saved) && saved.length) {
        const valid = saved.filter((m) => m && (m.type === 'user' || m.type === 'bot') && typeof m.content === 'string');
        if (valid.length) return valid.map((m) => ({ ...m, timestamp: Number.isNaN(new Date(m.timestamp).getTime()) ? new Date() : new Date(m.timestamp) }));
      }
    } catch { /* Start a fresh conversation if browser storage is unavailable. */ }
    return [welcomeMessage()];
  });
  const hasConversation = messages.some(message => message.type === 'user');

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [reasoningStep, setReasoningStep] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [speechEnabled, setSpeechEnabled] = useState(false);

  // Escalation Modal States
  const [isEscalationOpen, setIsEscalationOpen] = useState(false);
  const [escalationData, setEscalationData] = useState({
    name: '',
    email: '',
    phone: '',
    inquiryType: 'General Management Inquiry',
    message: ''
  });
  const [escalationStatus, setEscalationStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [escalationFeedback, setEscalationFeedback] = useState('');

  const messageViewportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isEscalationOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsEscalationOpen(false);
      if (event.key !== 'Tab') return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, textarea, select') || []).filter(el => el.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, [isEscalationOpen]);

  useEffect(() => {
    const field = inputRef.current;
    if (field) { field.style.height = 'auto'; field.style.height = `${Math.min(field.scrollHeight, 120)}px`; }
  }, [input]);

  useEffect(() => {
    if (!speechEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    return () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); };
  }, [speechEnabled]);

  // Save history
  useEffect(() => {
    try {
      localStorage.setItem('tedx_ai_chat_history', JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
  }, [messages]);

  // Keep the conversation inside its panel; never move the surrounding page.
  useEffect(() => {
    const viewport = messageViewportRef.current;
    if (viewport) viewport.scrollTo({ top: viewport.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [messages, isTyping, reasoningStep, reduceMotion]);

  const handleCopy = async (id: string, text: string) => {
    const parsed = new DOMParser().parseFromString(formatMarkdownToHtml(text), 'text/html');
    const plain = parsed.body.textContent || '';
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedId(id);
      setCopyFeedback('Answer copied.');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopyFeedback('Copy is unavailable in this browser. You can select the answer to copy it.');
    }
  };

  const handleClear = () => {
    if (isTyping) return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setMessages([welcomeMessage()]);
    setInput('');
    setCopiedId(null);
    setCopyFeedback('');
    inputRef.current?.focus();
  };

  const speakText = (text: string) => {
    if (!speechEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const plain = text.replace(/<[^>]*>?/gm, '');
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isTyping) return;

    const userMsgId = Date.now().toString();
    const userMessage: ChatMessage = {
      id: userMsgId,
      type: 'user',
      content: trimmed,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Build conversation history for Gemini (only what we've chatted so far)
    const historyForAI = messages
      .filter(m => !m.isThinking)
      .map(m => ({ role: m.type === 'user' ? 'user' : 'assistant', content: m.content }));

    let botContent = '';
    let botQuickActions: import('../utils/chatbotUtils').QuickAction[] | undefined;
    let shouldEscalate = false;

    const currentConference = getConferenceResponse(trimmed, {
        conferenceYear: getConferenceYear(settings),
        conferenceDateLabel: formatConferenceDate(settings),
        themeName: settings.themeName,
        themeDetails: settings.themeDetails,
        venueName: settings.venueName,
        ticketSalesStatus: settings.statusTicketSales,
      });
    if (currentConference) {
      botContent = currentConference.content;
      botQuickActions = currentConference.quickActions;
    } else {
    try {
      setReasoningStep('Finding your answer…');
      await new Promise(r => setTimeout(r, 200));

      const aiRes = await fetch('/.netlify/functions/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyForAI }),
      });

      const aiData = await aiRes.json();

      if (aiData.success && aiData.reply) {
        setReasoningStep('Preparing your answer…');
        await new Promise(r => setTimeout(r, 200));
        botContent = aiData.reply;
        shouldEscalate = !!aiData.autoEscalate;
      } else if (aiData.fallback) {
        // API unavailable or rate limited — fall back to knowledge base
        throw new Error(aiData.error || 'AI unavailable');
      } else {
        throw new Error('Unexpected AI response');
      }
    } catch {
      // Graceful fallback to chatbotUtils knowledge base
      setReasoningStep('Checking TEDxAmman information…');
      await new Promise(r => setTimeout(r, 280));
      const fallback = generateResponse(trimmed, {
        conferenceYear: getConferenceYear(settings),
        conferenceDateLabel: formatConferenceDate(settings),
        themeName: settings.themeName,
        themeDetails: settings.themeDetails,
        venueName: settings.venueName,
        ticketSalesStatus: settings.statusTicketSales,
      });
      botContent = fallback.content;
      botQuickActions = fallback.quickActions;
      shouldEscalate = !!fallback.autoEscalate;
    }

    }

    setReasoningStep(null);
    setIsTyping(false);

    const botMsgId = (Date.now() + 1).toString();
    const botMessage: ChatMessage = {
      id: botMsgId,
      type: 'bot',
      content: botContent,
      timestamp: new Date(),
      quickActions: botQuickActions,
    };

    setMessages(prev => [...prev, botMessage]);
    speakText(botContent);

    // Auto-open escalation modal when AI or fallback detects human/agent request
    if (shouldEscalate) {
      setTimeout(() => setIsEscalationOpen(true), 600);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalationData.name.trim() || !escalationData.email.trim() || !escalationData.phone.trim()) {
      setEscalationFeedback('Please fill out all required fields (Name, Email, Phone).');
      return;
    }

    setEscalationStatus('submitting');
    setEscalationFeedback('');

    try {
      const formattedTranscript = messages.map(m => ({
        type: m.type,
        content: m.content,
        timestamp: m.timestamp.toISOString()
      }));

      const res = await fetch('/.netlify/functions/agent-escalation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...escalationData,
          chatTranscript: formattedTranscript
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setEscalationStatus('success');
        setEscalationFeedback(data.message || 'Your inquiry and full conversation transcript have been successfully delivered to TEDxAmman Management.');
      } else {
        setEscalationStatus('error');
        setEscalationFeedback(data.message || 'Unable to deliver message to management. Please contact via WhatsApp or email directly.');
      }
    } catch {
      setEscalationStatus('error');
      setEscalationFeedback('Network error. Please message us on WhatsApp (+962 7 9049 2074) or email management@tedxamman.org.');
    }
  };

  return (
    <>
      {!embedded && <SEO
        path="/ai-agent"
        title="Ask Nashmi — Your TEDxAmman companion"
        description="Interact with Nashmi, the official TEDxAmman AI Agent for real-time answers regarding TEDxAmman 2027, organizing team recruitment, speaker applications, sponsorship, and past Roman Theatre talks."
      />}

      {!embedded && <Navbar />}
      <div className={embedded ? 'nashmi-root nashmi-embedded connect-agent-chat' : 'nashmi-root nashmi-page'}>
        <div className="nashmi-layout">
          {!embedded && <section className="nashmi-intro" aria-labelledby="nashmi-title">
            <p className="nashmi-eyebrow">TEDxAmman / Your companion</p>
            <h1 id="nashmi-title">Ask <span>Nashmi.</span></h1>
            <p className="nashmi-intro-lead">Curiosity starts here.</p>
            <p className="nashmi-intro-copy">Explore Beyond Why, plan your visit or find your place in our next chapter. One conversation away.</p>
            <div className="nashmi-topics" aria-label="Start with a topic">
              <p className="nashmi-topics-label">Where would you like to begin?</p>
              <div className="nashmi-topics-grid">{SUGGESTED_PROMPTS.map((item, index) => (
                <button key={item.title} onClick={() => sendMessage(item.prompt)} disabled={isTyping}>
                  <span className="nashmi-topic-number">0{index + 1}</span>
                  <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                </button>
              ))}</div>
            </div>
            <div className="nashmi-intro-contact"><span>Prefer a human conversation?</span><button onClick={() => setIsEscalationOpen(true)}>Talk to our team</button></div>
          </section>}

          <section className="nashmi-chat" aria-label="Ask Nashmi">
            <header className="nashmi-chat-header">
              <div className="nashmi-identity"><span className="nashmi-monogram" aria-hidden="true">n<span>.</span></span><div><h2>Nashmi</h2><p>TEDxAmman AI companion</p></div></div>
              <div className="nashmi-tools">
                <button onClick={() => setSpeechEnabled(!speechEnabled)} aria-label={speechEnabled ? 'Disable voice output' : 'Enable voice output'} aria-pressed={speechEnabled} title={speechEnabled ? 'Disable voice output' : 'Enable voice output'}>{speechEnabled ? <FiVolume2 /> : <FiVolumeX />}</button>
                <button onClick={handleClear} disabled={isTyping || !hasConversation} aria-label="Start a new conversation" title="Start a new conversation"><FiTrash2 /></button>
              </div>
            </header>

            <div ref={messageViewportRef} role="log" aria-label="Conversation with Nashmi" aria-live="polite" aria-busy={isTyping} className={`nashmi-messages ${hasConversation ? '' : 'is-welcome'}`} tabIndex={0}>
              {!hasConversation ? <div className="nashmi-welcome">
                <div className="nashmi-welcome-mark" aria-hidden="true">x</div>
                <p className="nashmi-eyebrow">A little curiosity. A new perspective.</p>
                <h3>Hello, I’m Nashmi.</h3>
                <p>Your guide to TEDxAmman.<br />What would you like to discover?</p>
                <div className="nashmi-starters">{SUGGESTED_PROMPTS.map(item => <button key={item.title} onClick={() => sendMessage(item.prompt)}>{item.title}</button>)}</div>
              </div> : <AnimatePresence initial={false}>{messages.map(message => (
                <motion.article key={message.id} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }} className={`nashmi-message nashmi-message--${message.type}`}>
                  <div className="nashmi-message-meta"><span>{message.type === 'user' ? 'You' : 'Nashmi'}</span><time>{message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>
                  <div className="nashmi-message-content" dir="auto">{message.type === 'bot' ? <BotMessageRenderer content={message.content} /> : <span>{message.content}</span>}</div>
                  {!!message.quickActions?.length && <div className="nashmi-message-actions">{message.quickActions.map((action, index) => action.url && isSafeChatUrl(action.url) ? (
                    <a key={index} href={action.url} target={action.isExternal ? '_blank' : undefined} rel={action.isExternal ? 'noopener noreferrer' : undefined}>{cleanActionLabel(action.label)}{action.isExternal && <FiExternalLink />}</a>
                  ) : action.onClickPrompt ? (
                    <button key={index} disabled={isTyping} onClick={() => { const prompt = action.onClickPrompt!; if (prompt === '__ESCALATE__' || prompt.toLowerCase().includes('management')) setIsEscalationOpen(true); else sendMessage(prompt); }}>{cleanActionLabel(action.label)}</button>
                  ) : null)}</div>}
                  {message.type === 'bot' && <div className="nashmi-message-footer"><button onClick={() => handleCopy(message.id, message.content)} aria-label={copiedId === message.id ? 'Answer copied' : 'Copy answer'}>{copiedId === message.id ? <FiCheck /> : <FiCopy />}{copiedId === message.id ? 'Copied' : 'Copy'}</button><button onClick={() => setIsEscalationOpen(true)}>Ask our team</button></div>}
                </motion.article>
              ))}</AnimatePresence>}
              {isTyping && <div className="nashmi-thinking" role="status"><span aria-hidden="true" /><p>{reasoningStep || 'Preparing your answer…'}</p></div>}
            </div>

            <p className="sr-only" role="status">{copyFeedback}</p>
            <div className="nashmi-compose-area">
              {!embedded && hasConversation && <details className="nashmi-mobile-topics"><summary>Explore another topic</summary><div>{SUGGESTED_PROMPTS.map(item => <button key={item.title} disabled={isTyping} onClick={() => sendMessage(item.prompt)}>{item.title}</button>)}</div></details>}
              {embedded && <div className="nashmi-embedded-topics">{SUGGESTED_PROMPTS.slice(0, 4).map(item => <button key={item.title} disabled={isTyping} onClick={() => sendMessage(item.prompt)}>{item.title}</button>)}</div>}
              <form onSubmit={handleSubmit} className="nashmi-composer">
                <textarea aria-label="Your question for Nashmi" ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} rows={1} placeholder="Ask Nashmi a question…" />
                <button type="submit" disabled={!input.trim() || isTyping} aria-label="Send question"><span>Send</span><FiSend /></button>
              </form>
              <div className="nashmi-compose-note"><span>AI answers may need confirmation. <button onClick={() => setIsEscalationOpen(true)}>Ask our team.</button></span><span className="nashmi-keyboard-hint">Enter to send · Shift + Enter for a new line</span></div>
            </div>
          </section>
        </div>
        {!embedded && <div className="nashmi-page-foot"><span>Rooted in Amman. Open to your questions.</span><Link to="/about#questions">Explore common questions</Link></div>}

        {/* ─── Management Escalation Modal ─── */}
        <AnimatePresence>
          {isEscalationOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 20 }}
                transition={{ duration: reduceMotion ? 0 : .2 }}
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="nashmi-dialog-title"
                className="nashmi-dialog relative w-full max-w-lg bg-[#111116] border border-ted-red/30 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden font-sans text-white"
              >
                {/* Close Button */}
                <button
                  onClick={() => {
                    setIsEscalationOpen(false);
                    setEscalationStatus('idle');
                    setEscalationFeedback('');
                  }}
                  aria-label="Close contact form"
                  className="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                >
                  <FiX className="w-5 h-5" />
                </button>

                {/* Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-ted-red flex items-center justify-center text-white shadow-lg shadow-ted-red/20 font-bold border border-white/20">
                    <FiUser className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 id="nashmi-dialog-title" className="text-lg font-black text-white">Talk to our team</h3>
                    <p className="text-xs text-gray-400">Share your question and this conversation with TEDxAmman.</p>
                  </div>
                </div>

                {escalationStatus === 'success' ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                      <FiCheck className="w-7 h-7" />
                    </div>
                    <h4 className="text-lg font-bold text-white">Inquiry Received!</h4>
                    <p className="text-sm text-gray-300 max-w-sm mx-auto leading-relaxed">
                      {escalationFeedback}
                    </p>
                    <div className="pt-4 flex flex-col gap-2.5">
                      <a
                        href="https://api.whatsapp.com/send/?phone=96279492074"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-md"
                      >
                        <FaWhatsapp className="w-4 h-4" />
                        Also Chat on WhatsApp (+962 7 9049 2074)
                      </a>
                      <button
                        onClick={() => {
                          setIsEscalationOpen(false);
                          setEscalationStatus('idle');
                        }}
                        className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-semibold text-xs transition-colors"
                      >
                        Return to Chat
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleEscalateSubmit} className="space-y-3.5">
                    {escalationFeedback && escalationStatus === 'error' && (
                      <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                        <FiAlertCircle className="w-4 h-4 shrink-0 text-ted-red" />
                        <span>{escalationFeedback}</span>
                      </div>
                    )}

                    <div>
                      <label htmlFor="nashmi-contact-name" className="block text-xs font-semibold text-gray-300 mb-1">Your Full Name *</label>
                      <input
                        id="nashmi-contact-name"
                        type="text"
                        required
                        value={escalationData.name}
                        onChange={e => setEscalationData({ ...escalationData, name: e.target.value })}
                        placeholder="e.g. Sarah Mansour"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-ted-red text-sm text-white placeholder-gray-500 outline-none transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="nashmi-contact-email" className="block text-xs font-semibold text-gray-300 mb-1">Email Address *</label>
                        <input
                          id="nashmi-contact-email"
                        type="email"
                          required
                          value={escalationData.email}
                          onChange={e => setEscalationData({ ...escalationData, email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-ted-red text-sm text-white placeholder-gray-500 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor="nashmi-contact-phone" className="block text-xs font-semibold text-gray-300 mb-1">Phone Number (with Country Code) *</label>
                        <input
                          id="nashmi-contact-phone"
                        type="tel"
                          required
                          value={escalationData.phone}
                          onChange={e => setEscalationData({ ...escalationData, phone: e.target.value })}
                          placeholder="+962 7 9000 0000"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-ted-red text-sm text-white placeholder-gray-500 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="nashmi-contact-topic" className="block text-xs font-semibold text-gray-300 mb-1">Inquiry Topic</label>
                      <select
                        id="nashmi-contact-topic"
                        value={escalationData.inquiryType}
                        onChange={e => setEscalationData({ ...escalationData, inquiryType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#16161c] border border-white/10 focus:border-ted-red text-sm text-white outline-none transition-all"
                      >
                        <option value="Sponsorship & Brand Partnerships">Sponsorship & Brand Partnerships</option>
                        <option value="Speaker Nomination & Talk Proposal">Speaker Nomination & Talk Proposal</option>
                        <option value="2027 Core Organizing Team Application">2027 Core Organizing Team Application</option>
                        <option value="VIP Ticketing & Group Bookings">VIP Ticketing & Group Bookings</option>
                        <option value="Press & Media Accreditation">Press & Media Accreditation</option>
                        <option value="General Management Inquiry">General Management Inquiry</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="nashmi-contact-note" className="block text-xs font-semibold text-gray-300 mb-1">Specific Question or Note (Optional)</label>
                      <textarea
                        id="nashmi-contact-note"
                        rows={2}
                        value={escalationData.message}
                        onChange={e => setEscalationData({ ...escalationData, message: e.target.value })}
                        placeholder="Any additional details you'd like our management team to know..."
                        className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 focus:border-ted-red text-sm text-white placeholder-gray-500 outline-none resize-none transition-all"
                      />
                    </div>

                    {/* WhatsApp Fast Track Box */}
                    <div className="p-3 rounded-2xl bg-emerald-950/30 border border-emerald-500/25 flex items-center justify-between gap-3 text-xs text-gray-300">
                      <div>
                        <span className="font-bold text-emerald-400 block">Need fast WhatsApp assistance?</span>
                        <span className="text-[11px] text-gray-400">Response in 24–72 business hours</span>
                      </div>
                      <a
                        href="https://api.whatsapp.com/send/?phone=96279492074"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] uppercase tracking-wider shrink-0 transition-colors shadow-sm"
                      >
                        <FaWhatsapp className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={escalationStatus === 'submitting'}
                      className="w-full py-3.5 rounded-xl bg-ted-red hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-ted-red/25 flex items-center justify-center gap-2"
                    >
                      {escalationStatus === 'submitting' ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Delivering Transcript to Management...</span>
                        </>
                      ) : (
                        <>
                          <FiSend className="w-3.5 h-3.5" />
                          <span>Send Transcript to Management</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </>
  );
};

export default AIAgent;
