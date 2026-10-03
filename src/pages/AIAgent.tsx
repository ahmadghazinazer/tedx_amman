import React, { useState, useRef, useEffect, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { generateResponse, ExtendedChatbotResponse, QuickAction } from '../utils/chatbotUtils';
import {
  FiSend,
  FiTrash2,
  FiCopy,
  FiCheck,
  FiArrowLeft,
  FiGlobe,
  FiExternalLink,
  FiVolume2,
  FiVolumeX,
  FiRefreshCw,
  FiCpu,
  FiZap,
  FiCompass,
  FiUser,
  FiMail,
  FiPhone,
  FiMessageSquare,
  FiX,
  FiAlertCircle
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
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
  {
    icon: '🚀',
    category: 'Organizing Team',
    title: 'Apply to Join 2027 Team',
    prompt: 'How can I apply to join the TEDxAmman 2027 core organizing team, and what is the deadline?'
  },
  {
    icon: '🎤',
    category: 'Speakers',
    title: 'Speak at TEDxAmman 2027',
    prompt: 'How can I apply or be considered as a speaker for TEDxAmman 2027?'
  },
  {
    icon: '🤝',
    category: 'Sponsorship',
    title: 'Sponsor Benefits & Rules',
    prompt: 'What are the benefits of sponsoring TEDxAmman 2027, and can sponsors be speakers?'
  },
  {
    icon: '📅',
    category: 'Event Info',
    title: 'When is TEDxAmman 2027?',
    prompt: 'When and where will TEDxAmman 2027 take place?'
  },
  {
    icon: '🏆',
    category: 'Global Idea Search',
    title: 'Global Idea Search Winner',
    prompt: 'Who won the TED Global Idea Search at TEDxAmman and went to TED Vancouver?'
  },
  {
    icon: '👥',
    category: 'Leadership',
    title: 'Who Leads TEDxAmman?',
    prompt: 'Who are the founders and leadership team of TEDxAmman?'
  },
  {
    icon: '🎬',
    category: 'Talks',
    title: '2025 Talks Catalog',
    prompt: 'Where can I watch the 2025 talks from the Roman Theatre?'
  },
  {
    icon: '👤',
    category: 'Support',
    title: 'Talk to Human Agent',
    prompt: 'I want to contact an agent or transfer my inquiry to management.'
  },
  {
    icon: '🌐',
    category: 'Official Links',
    title: 'Official Links & Socials',
    prompt: 'What are the official TEDxAmman website, Instagram, and contact channels?'
  }
];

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

const AIAgent = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('tedx_ai_chat_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
      } catch {
        // fallback
      }
    }
    return [
      {
        id: 'welcome-1',
        type: 'bot',
        content:
          "Welcome! I'm **Nashmi** (نشمي), the official TEDxAmman AI Agent and digital concierge. 🤖✨<br/><br/>" +
          "I'm here to help with TEDxAmman questions, core organizing team applications, speaker nominations, tickets, partnerships, past Roman Theatre talks, and general conference information.<br/><br/>" +
          "How may I assist you today?",
        timestamp: new Date(),
        quickActions: [
          { label: '🚀 Apply to Join 2027 Team', onClickPrompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
          { label: '🎤 Apply as a Speaker', onClickPrompt: 'How can I apply to be a speaker at TEDxAmman 2027?' },
          { label: '🤝 Sponsorship & Rules', onClickPrompt: 'What are the benefits of sponsoring TEDxAmman 2027, and can sponsors be speakers?' },
          { label: '🏆 Global Idea Search Winner', onClickPrompt: 'Who won the TED Global Idea Search at TEDxAmman and went to TED Vancouver?' }
        ]
      }
    ];
  });

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [reasoningStep, setReasoningStep] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Save history
  useEffect(() => {
    try {
      localStorage.setItem('tedx_ai_chat_history', JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
  }, [messages]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, reasoningStep]);

  const handleCopy = (id: string, text: string) => {
    const plain = text.replace(/<[^>]*>?/gm, '');
    navigator.clipboard.writeText(plain);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClear = () => {
    const resetMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'bot',
      content: "Chat history cleared. 🧹 How can I assist you with TEDxAmman 2027?",
      timestamp: new Date(),
      quickActions: [
        { label: '🚀 Join 2027 Team Application', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '🎤 Speaker Nomination', url: '/nominate' },
        { label: '👥 Meet Our Team', url: '/ourteam' }
      ]
    };
    setMessages([resetMessage]);
    localStorage.removeItem('tedx_ai_chat_history');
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
    let usedAI = false;

    try {
      setReasoningStep('🧠 Connecting to TEDxAmman AI...');
      await new Promise(r => setTimeout(r, 200));

      const aiRes = await fetch('/.netlify/functions/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyForAI }),
      });

      const aiData = await aiRes.json();

      if (aiData.success && aiData.reply) {
        setReasoningStep('✨ Generating intelligent response...');
        await new Promise(r => setTimeout(r, 200));
        botContent = aiData.reply;
        shouldEscalate = !!aiData.autoEscalate;
        usedAI = true;
      } else if (aiData.fallback) {
        // API unavailable or rate limited — fall back to knowledge base
        throw new Error(aiData.error || 'AI unavailable');
      } else {
        throw new Error('Unexpected AI response');
      }
    } catch {
      // Graceful fallback to chatbotUtils knowledge base
      setReasoningStep('⚡ Querying knowledge base...');
      await new Promise(r => setTimeout(r, 280));
      const fallback = generateResponse(trimmed);
      botContent = fallback.content;
      botQuickActions = fallback.quickActions;
      shouldEscalate = !!fallback.autoEscalate;
      usedAI = false;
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
    if (e.key === 'Enter' && !e.shiftKey) {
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
    } catch (err: any) {
      setEscalationStatus('error');
      setEscalationFeedback('Network error. Please message us on WhatsApp (+962 7 9049 2074) or email management@tedxamman.org.');
    }
  };

  return (
    <>
      <SEO
        path="/ai-agent"
        title="Nashmi — TEDxAmman AI Agent | Digital Concierge"
        description="Interact with Nashmi, the official TEDxAmman AI Agent for real-time answers regarding TEDxAmman 2027, organizing team recruitment, speaker applications, sponsorship, and past Roman Theatre talks."
      />

      <main className="min-h-screen bg-[#060608] text-white flex flex-col font-sans relative overflow-hidden selection:bg-ted-red selection:text-white">

        {/* Background Ambient Glow & Neural Grid */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(230,43,30,0.14),transparent_60%)] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-ted-red/5 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 left-0 w-[400px] h-[400px] bg-red-900/10 rounded-full blur-[120px] pointer-events-none" />

        {/* Top Floating Glass Header */}
        <header className="sticky top-0 z-40 bg-[#09090c]/80 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between">

            {/* Left: Branding & Agent Status */}
            <div className="flex items-center gap-3.5">
              <Link
                to="/"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-white transition-colors"
                title="Back to Home"
              >
                <FiArrowLeft className="w-4 h-4" />
              </Link>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-ted-red to-orange-500 flex items-center justify-center text-white shadow-lg shadow-ted-red/20 font-black text-sm tracking-wider border border-white/20">
                    <HiSparkles className="w-5 h-5 animate-pulse" />
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#09090c]" />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                      Nashmi <span className="text-ted-red">AI Agent</span>
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-ted-red/15 border border-ted-red/30 text-[10px] font-bold text-red-400 uppercase tracking-wider">
                      <FiZap className="w-2.5 h-2.5" /> 2027 Engine
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 flex items-center gap-1.5 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Official TEDxAmman Concierge
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Quick Tools & Escalation Button */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsEscalationOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ted-red/20 hover:bg-ted-red/30 border border-ted-red/40 text-red-300 hover:text-white text-xs font-bold transition-all shadow-sm"
                title="Transfer Conversation to Management"
              >
                <FiUser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Contact Management</span>
              </button>

              <button
                onClick={() => setSpeechEnabled(!speechEnabled)}
                className={`p-2 rounded-xl border transition-all text-xs font-semibold flex items-center gap-1.5 ${
                  speechEnabled
                    ? 'bg-ted-red/20 border-ted-red/40 text-ted-red shadow-sm'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-400 hover:text-white'
                }`}
                title={speechEnabled ? 'Voice output enabled' : 'Enable voice output'}
              >
                {speechEnabled ? <FiVolume2 className="w-4 h-4" /> : <FiVolumeX className="w-4 h-4" />}
              </button>

              <button
                onClick={handleClear}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-red-400 transition-colors text-xs font-semibold flex items-center gap-1.5"
                title="Clear Chat History"
              >
                <FiTrash2 className="w-4 h-4" />
              </button>
            </div>

          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 flex flex-col justify-between pt-6 pb-4 relative z-10 overflow-hidden">

          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-6 max-h-[calc(100vh-250px)] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent pb-4">

            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.3 }}
                  className={`flex gap-3.5 sm:gap-4 ${
                    message.type === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {/* Bot Avatar */}
                  {message.type === 'bot' && (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-ted-red via-red-600 to-orange-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-ted-red/20 border border-white/20 mt-1">
                      <FiCpu className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div className={`flex flex-col max-w-[88%] sm:max-w-[80%] ${message.type === 'user' ? 'items-end' : 'items-start'}`}>

                    {/* Author & Timestamp Header */}
                    <div className="flex items-center gap-2 mb-1.5 px-1">
                      <span className="text-[11px] font-bold tracking-wide text-gray-400">
                        {message.type === 'user' ? 'You' : 'Nashmi (TEDxAmman AI)'}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Bubble Card */}
                    <div
                      className={`p-4 sm:p-5 rounded-3xl relative text-sm sm:text-[0.93rem] leading-relaxed transition-all shadow-md ${
                        message.type === 'user'
                          ? 'bg-gradient-to-br from-[#e62b1e] to-[#b81d12] text-white rounded-tr-sm border border-red-400/20'
                          : 'bg-[#111116]/90 backdrop-blur-md text-gray-200 rounded-tl-sm border border-white/10 hover:border-white/15'
                      }`}
                    >
                      <BotMessageRenderer content={message.content} />

                      {/* Quick Actions Buttons */}
                      {message.quickActions && message.quickActions.length > 0 && (
                        <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap gap-2">
                          {message.quickActions.map((action, idx) => (
                            action.url ? (
                              <a
                                key={idx}
                                href={action.url}
                                target={action.isExternal ? '_blank' : undefined}
                                rel={action.isExternal ? 'noopener noreferrer' : undefined}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-all hover:scale-[1.02]"
                              >
                                {action.label}
                                <FiExternalLink className="w-3 h-3 opacity-70" />
                              </a>
                            ) : action.onClickPrompt ? (
                              <button
                                key={idx}
                                onClick={() => {
                                  const prompt = action.onClickPrompt!;
                                  if (prompt === '__ESCALATE__' || prompt.toLowerCase().includes('management')) {
                                    setIsEscalationOpen(true);
                                  } else {
                                    sendMessage(prompt);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ted-red/20 hover:bg-ted-red/30 border border-ted-red/40 text-xs font-semibold text-red-200 hover:text-white transition-all hover:scale-[1.02]"
                              >
                                <span>💬</span>
                                {action.label}
                              </button>
                            ) : null
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Copy Tool for Bot Message */}
                    {message.type === 'bot' && (
                      <div className="flex items-center gap-2 mt-1.5 px-1">
                        <button
                          onClick={() => handleCopy(message.id, message.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 transition-colors p-1"
                        >
                          {copiedId === message.id ? (
                            <>
                              <FiCheck className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400 font-medium">Copied!</span>
                            </>
                          ) : (
                            <>
                              <FiCopy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => setIsEscalationOpen(true)}
                          className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-red-400 transition-colors p-1"
                        >
                          <FiUser className="w-3 h-3" />
                          <span>Talk to Team</span>
                        </button>
                      </div>
                    )}

                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Reasoning / Thinking Animation */}
            {isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3.5"
              >
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-ted-red to-orange-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-ted-red/20 border border-white/20">
                  <HiSparkles className="w-4 h-4 animate-spin" />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#111116] border border-ted-red/30 flex items-center gap-3 shadow-lg">
                  <div className="flex gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-ted-red animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-ted-red animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-ted-red animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-xs text-gray-300 font-medium tracking-wide">
                    {reasoningStep || 'Reasoning...'}
                  </span>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Area: Suggestions Carousel + Input Bar */}
          <div className="pt-3">

            {/* Suggested Prompts Horizon Scroll */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2.5 pt-1 scrollbar-none">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider shrink-0 flex items-center gap-1 pl-1">
                <FiZap className="w-3 h-3 text-ted-red" /> Quick Topics:
              </span>
              {SUGGESTED_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(item.prompt)}
                  disabled={isTyping}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 hover:border-ted-red/40 text-xs text-gray-300 hover:text-white transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  <span>{item.icon}</span>
                  <span className="font-semibold">{item.title}</span>
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="relative bg-[#111116]/95 backdrop-blur-xl border border-white/15 focus-within:border-ted-red rounded-2xl p-2 sm:p-2.5 shadow-2xl transition-all flex items-center gap-2"
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder="Ask about TEDxAmman 2027, applying to join team, speaking, sponsorship..."
                className="w-full bg-transparent px-3 py-2 text-sm sm:text-base text-white placeholder-gray-500 outline-none resize-none max-h-32 min-h-[42px] leading-snug"
              />

              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="h-10 px-5 rounded-xl bg-gradient-to-r from-ted-red to-orange-600 hover:from-red-700 hover:to-orange-700 disabled:opacity-40 disabled:hover:from-ted-red disabled:hover:to-orange-600 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-ted-red/25 shrink-0"
              >
                <span>Send</span>
                <FiSend className="w-3.5 h-3.5" />
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] text-gray-500 px-2 pt-2">
              <span>TEDxAmman 2027 • Official AI Assistant</span>
              <span>Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-gray-400 font-mono text-[10px]">Enter ↵</kbd> to send</span>
            </div>

          </div>

        </div>

        {/* ─── Management Escalation Modal ─── */}
        <AnimatePresence>
          {isEscalationOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative w-full max-w-lg bg-[#111116] border border-ted-red/30 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden font-sans text-white"
              >
                {/* Close Button */}
                <button
                  onClick={() => {
                    setIsEscalationOpen(false);
                    setEscalationStatus('idle');
                    setEscalationFeedback('');
                  }}
                  className="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                >
                  <FiX className="w-5 h-5" />
                </button>

                {/* Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-ted-red to-orange-600 flex items-center justify-center text-white shadow-lg shadow-ted-red/20 font-bold border border-white/20">
                    <FiUser className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white">Transfer to Management</h3>
                    <p className="text-xs text-gray-400">Send your inquiry + chat summary directly to our team</p>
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
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Your Full Name *</label>
                      <input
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
                        <label className="block text-xs font-semibold text-gray-300 mb-1">Email Address *</label>
                        <input
                          type="email"
                          required
                          value={escalationData.email}
                          onChange={e => setEscalationData({ ...escalationData, email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-ted-red text-sm text-white placeholder-gray-500 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1">Phone Number (with Country Code) *</label>
                        <input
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
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Inquiry Topic</label>
                      <select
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
                      <label className="block text-xs font-semibold text-gray-300 mb-1">Specific Question or Note (Optional)</label>
                      <textarea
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
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-ted-red to-orange-600 hover:from-red-700 hover:to-orange-700 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-ted-red/25 flex items-center justify-center gap-2"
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

      </main>
    </>
  );
};

export default AIAgent;
