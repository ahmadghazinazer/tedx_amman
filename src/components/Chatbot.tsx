import { ReactNode, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Message } from '../types/chat';
import { getConferenceResponse, generateResponse, ExtendedChatbotResponse, QuickAction } from '../utils/chatbotUtils';
import { FiX, FiSend, FiMaximize2, FiExternalLink } from 'react-icons/fi';
import { FiMessageSquare } from 'react-icons/fi';

import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

interface EnhancedMessage extends Message {
  quickActions?: QuickAction[];
}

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
  '/speakers': '2027 Speakers',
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
  '/legacy': 'Legacy 2025',
  '/media': 'Press & Media',
  '/invite': 'VIP Invitation',
  '/ai-agent': 'AI Concierge',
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
    case 'br': return <br key={key} />;
    case 'strong': return <strong key={key} className="font-bold">{children}</strong>;
    case 'ul': return <ul key={key} className="list-disc pl-4 space-y-1 my-1">{children}</ul>;
    case 'li': return <li key={key}>{children}</li>;
    case 'a': {
      const href = element.getAttribute('href') || '';
      if (!isSafeChatUrl(href)) return <span key={key}>{children}</span>;
      const external = href.startsWith('https://') || href.startsWith('mailto:');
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
          className="font-semibold text-ted-red hover:underline inline-flex items-center gap-0.5"
        >
          {children}
          {external && <FiExternalLink className="w-2.5 h-2.5 inline-block opacity-70" />}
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
        <code key={key} className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-xs font-mono">
          {children}
        </code>
      );
    }
    default: return <span key={key}>{children}</span>;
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

  // 2. Convert `code` paths like `/past-talks` into clickable links
  formatted = formatted.replace(/`(\/[a-zA-Z0-9_-]+)`/g, (match, path) => {
    const label = PAGE_DISPLAY_NAMES[path] || path;
    return `<a href="${path}">${label}</a>`;
  });

  // 3. Convert bare recognized internal paths like /past-talks or /nominate into clickable links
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

const BotMessageContent = ({ content }: { content: string }) => {
  const htmlContent = formatMarkdownToHtml(content);
  const document = new DOMParser().parseFromString(htmlContent, 'text/html');
  return <>{Array.from(document.body.childNodes).map((node, index) => renderChatNode(node, String(index)))}</>;
};

const Chatbot = ({ initiallyOpen = false }: { initiallyOpen?: boolean }) => {
  const { settings } = useSiteSettings();
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<EnhancedMessage[]>([
    {
      id: '1',
      type: 'bot',
      content: "👋 Hi! I'm **Nashmi** (نشمي), the official TEDxAmman AI Agent.<br/><br/>I'm here to help with TEDxAmman 2027 questions, organizing team applications, speaker nominations, tickets, partnerships, past talks, and general conference information.",
      timestamp: new Date(),
      quickActions: [
        { label: '🚀 Join 2027 Team', onClickPrompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
        { label: '🎤 Speaker Nomination', onClickPrompt: 'How can I apply to be a speaker at TEDxAmman 2027?' },
        { label: '🤝 Sponsor Benefits', onClickPrompt: 'What are the benefits of sponsoring TEDxAmman 2027, and can sponsors be speakers?' },
        { label: '👤 Contact Team', url: '/ai-agent' }
      ]
    }
  ]);
  const [input, setInput] = useState('');
  const launcherRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeChat = () => {
    setIsOpen(false);
    launcherRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus({ preventScroll: true });
  }, [isOpen]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    // Add user message
    const userMessage: EnhancedMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: trimmed,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    const historyForAI = messages.map(m => ({
      role: m.type === 'user' ? 'user' : 'assistant',
      content: m.content
    }));

    let botContent = '';
    let botQuickActions: QuickAction[] | undefined;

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
      const res = await fetch('/.netlify/functions/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyForAI }),
      });

      const data = await res.json();
      if (data.success && data.reply) {
        botContent = data.reply;
      } else {
        throw new Error(data.error || 'AI unavailable');
      }
    } catch {
      // Fallback to local pattern matching
      const response: ExtendedChatbotResponse = generateResponse(trimmed, {
        conferenceYear: getConferenceYear(settings),
        conferenceDateLabel: formatConferenceDate(settings),
        themeName: settings.themeName,
        themeDetails: settings.themeDetails,
        venueName: settings.venueName,
        ticketSalesStatus: settings.statusTicketSales,
      });
      botContent = response.content;
      botQuickActions = response.quickActions;
    }

    }

    setIsTyping(false);

    const botMessage: EnhancedMessage = {
      id: (Date.now() + 1).toString(),
      type: 'bot',
      content: botContent,
      timestamp: new Date(),
      quickActions: botQuickActions
    };
    setMessages(prev => [...prev, botMessage]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  return (
    <>
      {/* Chat Toggle Button */}
      <motion.button
        className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 sm:right-6 bg-ted-red text-white p-3.5 sm:p-4 rounded-full shadow-2xl z-50 flex items-center justify-center border-2 border-white/20 hover:shadow-red-600/40"
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        ref={launcherRef}
        onClick={() => isOpen ? closeChat() : setIsOpen(true)}
        aria-label={isOpen ? 'Close TEDxAmman AI chat' : 'Open TEDxAmman AI chat'}
        aria-expanded={isOpen}
      >
        {isOpen ? <FiX size={22} /> : (
          <div className="relative">
            <FiMessageSquare size={22} />

          </div>
        )}
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-3 sm:right-6 w-[calc(100vw-1.5rem)] sm:w-[400px] h-[min(540px,calc(100dvh-7.5rem-env(safe-area-inset-bottom)))] bg-white dark:bg-[#0e0e12] rounded-2xl shadow-2xl z-50 flex flex-col border border-gray-200 dark:border-white/10 overflow-hidden font-sans"
            onKeyDown={event => {
              if (event.key === 'Escape') { event.stopPropagation(); closeChat(); }
            }}
            role="dialog"
            aria-label="TEDxAmman AI Chat Assistant"
          >
            {/* Chat Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-ted-black via-[#1c0808] to-ted-black border-b border-white/10 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-ted-red to-orange-500 flex items-center justify-center text-white shadow-md text-xs font-bold border border-white/20">
                  <FiMessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-white leading-tight">Nashmi (TEDxAmman AI)</h3>

                  </div>
                  <p className="text-[11px] text-gray-400 leading-tight">Verified 2027 Knowledge Base</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Link
                  to="/ai-agent"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors"
                  aria-label="Open full-screen chat"
                  title="Open Fullscreen AI Agent"
                >
                  <FiMaximize2 className="w-3.5 h-3.5" />
                </Link>
                <button
                  ref={closeButtonRef}
                  onClick={closeChat}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                  aria-label="Close chat window"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gray-50 dark:bg-[#0b0b0e]">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${
                      message.type === 'user'
                        ? 'bg-ted-red text-white rounded-tr-xs'
                        : 'bg-white dark:bg-[#16161c] text-gray-800 dark:text-gray-200 rounded-tl-xs border border-gray-100 dark:border-white/10'
                    }`}
                  >
                    <div>
                      {message.type === 'user' ? message.content : <BotMessageContent content={message.content} />}
                    </div>

                    {/* Quick action buttons in bubble */}
                    {message.quickActions && message.quickActions.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/10 flex flex-wrap gap-1.5">
                        {message.quickActions.map((action, idx) => (
                          action.url ? (
                            <a
                              key={idx}
                              href={action.url}
                              target={action.isExternal ? '_blank' : undefined}
                              rel={action.isExternal ? 'noopener noreferrer' : undefined}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-[11px] font-semibold text-gray-800 dark:text-gray-200 transition-colors"
                            >
                              {action.label}
                              <FiExternalLink className="w-2.5 h-2.5 opacity-60" />
                            </a>
                          ) : action.onClickPrompt ? (
                            <button
                              key={idx}
                              onClick={() => handleSendMessage(action.onClickPrompt!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-ted-red/20 hover:bg-red-100 dark:hover:bg-ted-red/30 border border-red-200 dark:border-ted-red/30 text-[11px] font-semibold text-ted-red dark:text-red-300 transition-colors"
                            >
                              💬 {action.label}
                            </button>
                          ) : null
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="p-3 bg-white dark:bg-[#111115] border-t border-gray-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about 2027, team, speakers..."
                  aria-label="Message TEDxAmman AI Agent"
                  maxLength={500}
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-ted-red text-gray-900 dark:text-white placeholder-gray-400"
                />
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="bg-ted-red hover:bg-red-700 disabled:opacity-40 text-white p-2.5 rounded-xl transition-colors shrink-0"
                >
                  <FiSend size={16} />
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Chatbot;
