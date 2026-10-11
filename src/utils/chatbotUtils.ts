import { EVENT_2027 } from '../content/event2027';
import { withPublished2027Content } from '../content/conference2027';
import { ChatbotResponse } from '../types/chat';

export interface ChatbotSiteContext {
  conferenceYear: number;
  conferenceDateLabel: string;
  themeName: string;
  themeDetails: string;
  venueName: string;
  ticketSalesStatus: 'COMING_SOON' | 'OPEN' | 'WAITLIST' | 'SOLD_OUT';
}

export interface QuickAction {
  label: string;
  url?: string;
  onClickPrompt?: string;
  isExternal?: boolean;
}

export interface ExtendedChatbotResponse extends ChatbotResponse {
  quickActions?: QuickAction[];
  category?: 'team' | 'speakers' | 'conference' | 'tickets' | 'sponsors' | 'about' | 'general';
  autoEscalate?: boolean;
}

const generateBaseResponse = (question: string): ExtendedChatbotResponse => {
  const q = question.toLowerCase().trim();

  const has = (...terms: string[]) => terms.some(t => q.includes(t.toLowerCase()));
  // Word-boundary match — prevents 'hi' matching 'this', 'python', 'while', 'oythin', etc.
  const hasWord = (...words: string[]) => words.some(w => new RegExp(`(?<![a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`, 'i').test(q));

  // ──────────────────────────────────────────────────────────────────────────
  // 0. ESCALATION — TOP PRIORITY (checked before everything else)
  //    Catches: agent, human, typos (afnet, agnet), 'further help', transfer
  // ──────────────────────────────────────────────────────────────────────────
  const isEscalationRequest =
    /^(agent|afnet|agnet|egent|afent|human|escalate)$/.test(q) ||
    has(
      'talk to human', 'talk to a human', 'talk to someone', 'speak to human',
      'speak to someone', 'speak to an agent', 'speak to agent',
      'contact agent', 'contact an agent', 'contact a human',
      'connect to agent', 'connect to human', 'connect me to',
      'contact afnet', 'contact afent', 'contact agnet', 'contact egent',
      'an afnet', 'an agnet', 'an egent',
      'transfer to management', 'transfer my inquiry', 'transfer my conversation',
      'escalate', 'escalation',
      'need further help', 'further assistance', 'need more help', 'more assistance',
      'additional help', 'need more information', 'more support',
      'contact the team', 'reach the team', 'contact your team',
      'contact support', 'customer service',
      'real person', 'representative', 'staff member',
      'i want to contact', 'want to contact', 'want to reach',
      'تحدث مع شخص', 'تحويل للمشرف', 'موظف', 'خدمة عملاء',
      'تحويل', 'انسان', 'شخص حقيقي', 'وكيل', 'مساعدة اضافية'
    );

  if (isEscalationRequest) {
    return {
      autoEscalate: true,
      content:
        "👤 **TEDxAmman Direct Support:**<br/><br/>" +
        "For this part, the TEDxAmman team will need to assist directly. You can reach them at:<br/>" +
        "📬 <a href='mailto:contact@tedxamman.org' class='text-ted-red font-bold hover:underline'>contact@tedxamman.org</a><br/>" +
        "📱 <a href='https://api.whatsapp.com/send/?phone=96279492074' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>WhatsApp: +962 7 9049 2074</a><br/><br/>" +
        "*(باللغة العربية: لهذا الجزء تحديداً، يحتاج فريق TEDxAmman لمساعدتك بشكل مباشر عبر البريد أو واتساب).*<br/><br/>" +
        "⚠️ *The team typically responds within 24–72 business hours.*",
      category: 'general',
      quickActions: [
        { label: '📱 Chat on WhatsApp', url: 'https://api.whatsapp.com/send/?phone=96279492074', isExternal: true },
        { label: '📬 Contact Page', url: '/contact' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1. Identity, Name ("Who are you" / "ما اسمك") & Greetings
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('who are you', 'what is your name', 'your name', 'who are u', 'whats your name',
        'من انت', 'شو اسمك', 'ما اسمك', 'مين انت', 'عرف عن نفسك', 'نشمي', 'nashmi')
  ) {
    const isArabic = has('من انت', 'شو اسمك', 'ما اسمك', 'مين انت', 'عرف عن نفسك', 'نشمي');
    if (isArabic) {
      return {
        content:
          "أنا **نشمي**، المساعد الذكي الرسمي لـ TEDxAmman. 🤖✨<br/><br/>" +
          "موجود لمساعدتك في استفسارات المؤتمر، التقديم للفريق، المتحدثين، التذاكر، الشراكات، والمعلومات المتعلقة بـ TEDxAmman.<br/><br/>" +
          "كيف يمكنني مساعدتك اليوم؟",
        category: 'general',
        quickActions: [
          { label: '🚀 التقديم لفريق 2027', onClickPrompt: 'كيف يمكنني التقديم للانضمام لفريق تنظيم 2027؟' },
          { label: '🎤 ترشيح متحدث', onClickPrompt: 'كيف يمكنني الترشح كمتحدث في TEDxAmman 2027؟' },
          { label: '🤝 حزم الرعاية', onClickPrompt: 'ما هي حزم الرعاية المتاحة لـ TEDxAmman؟' },
          { label: '🎬 مشاهدة المحادثات السابقة', onClickPrompt: 'أين يمكنني مشاهدة محادثات 2025 السابقة؟' }
        ]
      };
    }
    return {
      content:
        "I'm **Nashmi**, the official TEDxAmman AI Agent. 🤖✨<br/><br/>" +
        "I'm here to help with TEDxAmman questions, applications, speakers, tickets, partnerships, past talks, and general conference information.<br/><br/>" +
        "How may I assist you today?",
      category: 'general',
      quickActions: [
        { label: '🚀 Apply to Join 2027 Team', onClickPrompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
        { label: '🎤 Apply as a Speaker', onClickPrompt: 'How can I apply to be a speaker at TEDxAmman 2027?' },
        { label: '🤝 Sponsorship & Rules', onClickPrompt: 'What are the benefits of sponsoring TEDxAmman 2027, and can sponsors be speakers?' },
        { label: '🎬 2025 Roman Theatre Talks', onClickPrompt: 'Tell me about the 2025 conference and past talks.' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1.5. Greetings & Pleasantries (English & Arabic)
  // ──────────────────────────────────────────────────────────────────────────
  if (
    (
      hasWord('hi', 'hey') ||
      has('hello', 'greetings', 'good morning', 'good afternoon', 'good evening',
          'marhaba', 'مرحبا', 'أهلا', 'اهلا', 'السلام عليكم', 'صباح الخير', 'مساء الخير', 'يا هلا') ||
      /^(salam|salaam|ahlan|hala|hiya|howdy|yo|sup|hey there|hi there)\b/i.test(q)
    ) &&
    !has('history', 'tell me about', 'about ted')
  ) {
    const isArabic = has('مرحبا', 'أهلا', 'اهلا', 'السلام عليكم', 'صباح الخير', 'مساء الخير', 'يا هلا');
    if (isArabic) {
      return {
        content:
          "أهلاً وسهلاً بك! 👋 أنا **نشمي**، المساعد الذكي الرسمي لـ TEDxAmman.<br/><br/>" +
          "يسعدني مساعدتك في كل ما يتعلق بـ **TEDxAmman 2027**، التقديم لفريق التنظيم، ترشيح المتحدثين، الشراكات والرعايات، وأرشيف محادثات 2025 في المدرج الروماني.<br/><br/>" +
          "كيف يمكنني خدمتك اليوم؟",
        category: 'general',
        quickActions: [
          { label: '🚀 التقديم لفريق 2027', onClickPrompt: 'كيف يمكنني التقديم للانضمام لفريق تنظيم 2027؟' },
          { label: '🎤 ترشيح متحدث', onClickPrompt: 'كيف يمكنني الترشح كمتحدث في TEDxAmman 2027؟' },
          { label: '🤝 حزم الرعاية', onClickPrompt: 'ما هي حزم الرعاية المتاحة لـ TEDxAmman؟' },
          { label: '🎬 مشاهدة المحادثات السابقة', onClickPrompt: 'أين يمكنني مشاهدة محادثات 2025 السابقة؟' }
        ]
      };
    }
    return {
      content:
        "Hello and welcome! 👋 I'm **Nashmi**, the official TEDxAmman AI Agent.<br/><br/>" +
        "I'm here to help with TEDxAmman 2027 questions, organizing team applications, speaker nominations, tickets, partnerships, past Roman Theatre talks, and general conference information.<br/><br/>" +
        "How may I assist you today?",
      category: 'general',
      quickActions: [
        { label: '🚀 Apply to Join 2027 Team', onClickPrompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
        { label: '🎤 Apply as a Speaker', onClickPrompt: 'How can I apply to be a speaker at TEDxAmman 2027?' },
        { label: '🤝 Sponsorship Packages', onClickPrompt: 'What sponsorship packages and benefits does TEDxAmman 2027 offer?' },
        { label: '🎬 TEDxAmman 2025', onClickPrompt: 'Tell me about the 2025 conference and past talks.' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Appreciation, Thanks & Courtesy
  // ──────────────────────────────────────────────────────────────────────────
  if (has('thank you', 'thanks', 'appreciate it', 'great job', 'awesome', 'شكرا', 'يسلمو', 'يعطيك العافية', 'مشكور', 'تمام', 'ممتاز', 'رائع')) {
    return {
      content:
        "You're very welcome! 😊 It's our pleasure. If there's anything else you'd like to explore about **TEDxAmman 2027**, don't hesitate to ask!<br/><br/>" +
        "*Ideas Change Everything.* ✨",
      category: 'general',
      quickActions: [
        { label: '🚀 2027 Team Application', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '👥 Meet the Team', url: '/ourteam' },
        { label: '🎬 Watch Past Talks', url: '/legacy#talks' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. What is TED / TEDx / TED Mission
  // ──────────────────────────────────────────────────────────────────────────
  if (has('what is ted', 'ted mission', 'difference between ted and tedx', 'ted vs tedx', 'ted license', 'what does ted stand for', 'ideas worth spreading', 'ما هو تيد', 'ما هو تيد اكس', 'الفرق بين تيد وتيد اكس')) {
    return {
      content:
        "💡 **About TED & TEDx:**<br/><br/>" +
        "• **The Global TED Mission:** TED is a global nonprofit dedicated to *Ideas Worth Spreading*. Founded in 1984 in California, TED brings together Technology, Entertainment, and Design — and has since expanded to cover science, humanities, business, culture, and global issues in 100+ languages.<br/><br/>" +
        "• **What is TEDx?** The 'x' stands for *independently organized TED event*. TEDx events are organized by passionate volunteer teams under an official license from TED, strictly following TED's non-commercial, non-partisan, and idea-focused guidelines.<br/><br/>" +
        "• **TED vs. TEDx:** Flagship TED conferences (e.g. TED Vancouver) are run directly by the global TED foundation. TEDx events like TEDxAmman are 100% community-driven and independently funded.<br/><br/>" +
        "• **TEDxAmman Prominence:** TEDxAmman is the **largest TEDx conference in the MENA region**, organized under the **Royal Patronage of HRH Princess Sumaya bint El Hassan** of Jordan.",
      category: 'about',
      quickActions: [
        { label: '📖 About TEDxAmman', url: '/about' },
        { label: '🏛️ TEDxAmman 2025', url: '/legacy' },
        { label: '🚀 Join 2027 Organizing Team', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3.5. Human Escalation / Speak with an Agent
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('human', 'agent', 'real person', 'talk to someone', 'customer service', 'support person',
      'contact team', 'escalate', 'representative', 'whatsapp agent',
      'انسان', 'شخص حقيقي', 'موظف', 'خدمة عملاء', 'تحدث مع شخص', 'تحويل للمشرف')
  ) {
    return {
      content:
        "👤 **Connect with the TEDxAmman Management Team:**<br/><br/>" +
        "If you need personalized assistance beyond what I can help with, you have two direct options:<br/><br/>" +
        "1. 💬 **Management Escalation (Full Transcript):**<br/>" +
        "Click *'Transfer to Management'* below — our AI Agent will compile the entire conversation and send it directly to <a href='mailto:management@tedxamman.org' class='text-ted-red font-bold hover:underline'>management@tedxamman.org</a>.<br/><br/>" +
        "2. 📱 **Direct WhatsApp:**<br/>" +
        "<a href='https://api.whatsapp.com/send/?phone=96279492074' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>+962 7 9049 2074</a><br/>" +
        "⚠️ *Responses typically take 24–72 business hours due to high inquiry volume.*",
      category: 'general',
      quickActions: [
        { label: '📨 Transfer Inquiry to Management', onClickPrompt: 'Please transfer my conversation to TEDxAmman management.' },
        { label: '📱 Chat on WhatsApp', url: 'https://api.whatsapp.com/send/?phone=96279492074', isExternal: true },
        { label: '📬 Contact Page', url: '/contact' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. Joining the 2027 Core Organizing Team / Volunteer Application
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('join team', 'join the team', 'organizing team', 'core team', 'volunteer', 'volunteering',
      'apply to join', 'application form', 'how to join', 'join tedx', 'be part of', 'work with you',
      'team link', 'google form', 'deadline', 'recruitment', 'hours', 'paid', 'unpaid', 'age requirement',
      'تطوع', 'انضمام', 'فريق التنظيم', 'طلب التطوع', 'كيف انضم', 'رابط التقديم', 'ساعات العمل', 'الموعد النهائي', 'وظيفة')
  ) {
    return {
      content:
        "🎉 **Applications for the TEDxAmman 2027 Core Organizing Team are OPEN!**<br/><br/>" +
        "We are building the multidisciplinary volunteer powerhouse behind the next historic edition of TEDxAmman 2027 in Amman, Jordan.<br/><br/>" +
        "🔗 **Direct Application Link:**<br/>" +
        "<a href='https://forms.gle/Sgt3xfvMjXngimydA' target='_blank' rel='noopener noreferrer' class='inline-flex items-center gap-1.5 px-4 py-2 my-2 rounded-xl bg-ted-red text-white font-bold text-xs uppercase tracking-wider hover:bg-red-700 transition-colors shadow-md'>👉 Open Google Application Form</a><br/><br/>" +
        "⏱️ **Rolling Review — Apply Immediately:**<br/>" +
        "• There is **no fixed calendar deadline**. Candidates are reviewed on a continuous rolling basis.<br/>" +
        "• *The form closes the instant all spots are filled.* Apply **now** before it's too late!<br/><br/>" +
        "📋 **Requirements:**<br/>" +
        "• Minimum age: **18 years old**.<br/>" +
        "• **Unpaid volunteer** — approximately **7–10 hours/week** commitment (higher in final weeks).<br/>" +
        "• Must attend in-person meetings in **Amman, Jordan**.<br/><br/>" +
        "🌟 **What You'll Gain:**<br/>" +
        "• Real leadership across Strategy, Curation, Stage Production, Operations, Partnerships, PR, Design & SWAT Team.<br/>" +
        "• Official **TEDxAmman Certificate of Contribution**.<br/>" +
        "• Mentorship, top-tier networking, portfolio work, and team merchandise.<br/><br/>" +
        "📌 **Selection Process:** Form ➔ Practical Task ➔ Interview ➔ Trial Period.",
      category: 'team',
      quickActions: [
        { label: '📝 Open Application Form', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '👥 Meet Current Team', url: '/ourteam' },
        { label: '🌐 Linktree Portal', url: 'https://linktr.ee/tedx_amman', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 5. Speaker Applications & Nominations
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('speaker', 'speakers', 'speak at', 'nominate', 'nomination', 'talk proposal', 'share an idea',
      'be considered as a speaker', 'call for speakers', 'speech', 'present a talk', 'give a talk',
      'متحدث', 'متحدثين', 'تقديم فكرة', 'القاء كلمة', 'ترشيح متحدث', 'كيف اصير متحدث', 'خطاب')
  ) {
    return {
      content:
        "🎤 **Interested in Speaking at TEDxAmman 2027?**<br/><br/>" +
        "We seek bold, original, evidence-backed ideas worth spreading from Jordan, MENA, and beyond!<br/><br/>" +
        "📬 **How to Submit:**<br/>" +
        "1. **Direct Email:** Send your talk synopsis, proposed angle, evidence/insights, and speaker bio to <a href='mailto:contact@tedxamman.org' class='text-ted-red font-bold hover:underline'>contact@tedxamman.org</a>.<br/>" +
        "2. **Online Nomination Form:** Submit via our <a href='/nominate' class='text-ted-red font-bold hover:underline'>Speaker Nomination page</a>.<br/><br/>" +
        "💡 **What Makes a Successful TEDx Talk?**<br/>" +
        "• A genuine, non-commercial **idea** — not a product pitch, political statement, or religious lecture.<br/>" +
        "• Authentic storytelling backed by real evidence, vulnerability, and actionable meaning.<br/>" +
        "• Adherence to TED format: maximum **18 minutes** (typically 12–15 mins), fully rehearsed.<br/><br/>" +
        "Our curation team carefully reviews every proposal. We wish you the best!",
      category: 'speakers',
      quickActions: [
        { label: '📨 Email contact@tedxamman.org', url: 'mailto:contact@tedxamman.org', isExternal: true },
        { label: '📋 Speaker Nomination Form', url: '/nominate' },
        { label: '🎬 Explore 2025 Talks', url: '/legacy#talks' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 6. Conference Date & Pre-Reveal (2027)
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('when is', 'when will', 'date', 'what day', 'conf date', 'timing', 'surprise',
      'متى', 'التاريخ', 'الموعد', 'اليوم', 'ساعة', 'اي سنة', 'مفاجأة')
  ) {
    return {
      content:
        "📅 **TEDxAmman 2027 Conference Date:**<br/><br/>" +
        "The planned date is 10 July 2027 in Amman, Jordan, subject to confirmation. Further updates will be shared through <a href='https://tedxamman.org' class='text-ted-red font-bold hover:underline'>tedxamman.org</a> and our official <a href='https://instagram.com/tedx_amman' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>@tedx_amman</a> Instagram.<br/><br/>" +
        "If you'd like, I can still help with organizing-team applications, speaker nominations, past talks, partnerships, or other currently available information.",
      category: 'conference',
      quickActions: [
        { label: '📸 Follow on Instagram', url: 'https://www.instagram.com/tedx_amman/', isExternal: true },
        { label: '🚀 Apply to Organizing Team', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '🎤 Speaker Nominations', url: '/nominate' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 7. Current conference theme and historical 2025 theme
  // ──────────────────────────────────────────────────────────────────────────
  if (has('theme', 'concept', 'power of why', 'موضوع', 'شعار', 'الثيم', 'قوة لماذا')) {
    return {
      content:
        "🎨 **TEDxAmman Theme Information:**<br/><br/>" +
        "• **TEDxAmman 2027 Theme:** Beyond Why — youth, peace and security; intelligence and technology; people, identity and community. Explore the theme at <a href='https://tedxamman.org' class='text-ted-red font-bold hover:underline'>tedxamman.org</a> and <a href='https://instagram.com/tedx_amman' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>@tedx_amman</a> for confirmed programme updates!<br/><br/>" +
        "• **TEDxAmman 2025 Theme (Historical): *'The Power of Why?'***<br/>" +
        "Explored how asking *Why?* sparks innovation, fuels action, and challenges the status quo across technology, entrepreneurship, and human resilience.",
      category: 'conference',
      quickActions: [
        { label: '🚀 2027 Team Application', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '📜 Explore TEDxAmman 2025', url: '/legacy' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 8. Vision, Mission & Purpose
  // ──────────────────────────────────────────────────────────────────────────
  if (has('vision', 'mission', 'purpose', 'why tedx', 'رؤية', 'رسالة', 'هدف')) {
    return {
      content:
        "🎯 **TEDxAmman Vision & Mission:**<br/><br/>" +
        "**Vision:** To ignite curiosity, inspire action, and amplify voices that challenge the status quo. We believe asking *'Why?'* drives progress — motivating individuals to look deeper, push boundaries, and create meaningful change locally and globally.<br/><br/>" +
        "**Mission:** To deliver a world-class experience showcasing visionary minds, bridging Amman's rich heritage with bold ideas. More than inspiration, TEDxAmman fosters collaboration, networking, and knowledge-sharing — empowering attendees to turn insights into action.",
      category: 'about',
      quickActions: [
        { label: '📖 About TEDxAmman', url: '/about' },
        { label: '🎬 Watch Past Talks', url: '/legacy#talks' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 9. Venue & Historic Roman Theatre
  // ──────────────────────────────────────────────────────────────────────────
  if (has('venue', 'location', 'where', 'roman theatre', 'amphitheatre', 'theater', 'odeon', 'hashemite square', 'مكان', 'الموقع', 'المدرج الروماني', 'وين المكان')) {
    return {
      content:
        "🏛️ **TEDxAmman 2025 Venue — Three Iconic Locations:**<br/><br/>" +
        "**1. Roman Theatre — Core TEDx Stage:**<br/>" +
        "The majestic 6,000-seat Roman Theatre in downtown Amman, built in the 2nd century AD (Emperor Antoninus Pius's reign). This was the main conference stage for all TED talks. Branding strictly follows TEDx guidelines — only the official TEDxAmman logo allowed on stage.<br/><br/>" +
        "**2. Hashemite Square — Sponsor Activations & Break Area:**<br/>" +
        "Central break area for all 4,000+ attendees, featuring custom-designed sponsor activation booths, mega screens showcasing sponsor content, interactive product experiences, and brand installations. Opens 4 hours before the conference for maximum sponsor visibility.<br/><br/>" +
        "**3. The Odeon Theatre — VIP Lounge:**<br/>" +
        "Exclusive 300-person VIP lounge reserved for VIPs, speakers, and premium sponsors. Only ONE VIP sponsor receives exclusive branding rights here. High-touch networking with speakers and leaders.<br/><br/>" +
        "🗓️ **TEDxAmman 2027 Venue:** Planned 2027 venues: Roman Theatre, Hashemite Square and Odeon Theatre, Amman. Subject to confirmation.",
      category: 'conference',
      quickActions: [
        { label: '🏛️ View Venue Page', url: '/location' },
        { label: '📸 2025 Roman Theatre Media', url: '/media' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 10. TED Global Idea Search at TEDxAmman (Historic Milestone)
  // ──────────────────────────────────────────────────────────────────────────
  if (has('global idea search', 'idea search', 'ted global', 'vancouver', 'فانكوفر', 'البحث العالمي', 'الفائز', 'nelly')) {
    return {
      content:
        "🌍 **TED Global Idea Search at TEDxAmman (Historic 2025 Milestone):**<br/><br/>" +
        "In 2025, TEDxAmman achieved a world-class milestone as **one of only 9 TEDx events worldwide** (the *first and only* across the entire MENA region and Europe) to host an official TED Global Idea Search, with the global TED management team flying to Amman to attend in person.<br/><br/>" +
        "**How It Worked:**<br/>" +
        "10 brilliant finalists were handpicked, coached, and curated by TED's global team. Each delivered a 6-minute talk at the Roman Theatre — competing for the chance to represent the MENA region at TED's flagship global conference.<br/><br/>" +
        "🏆 **The 2025 Global Winner — Nelly Attar:**<br/>" +
        "**Nelly Attar** — Lebanese-Saudi mountaineer, Guinness World Record holder, founder of MOVE (Saudi Arabia's first dance studio), and Laureus Sporting Moment Award winner — won the TED Global Idea Search. She was selected from all participants worldwide to deliver her talk at the giant **TED 2026 conference in Vancouver, Canada**, making history for the entire MENA region!<br/><br/>" +
        "Stream all 8 Global Idea Search talks on our <a href='/legacy#talks' class='text-ted-red font-bold hover:underline'>TEDxAmman 2025 talks</a>.",
      category: 'about',
      quickActions: [
        { label: '🎬 Watch Global Idea Search Talks', url: '/legacy#talks' },
        { label: '▶ TEDxAmman Global Film', url: 'https://www.youtube.com/watch?v=zj1gx0yrz8o&t=2s', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 11. Founders & Leadership Structure
  // ──────────────────────────────────────────────────────────────────────────
  if (
    has('organizer', 'organizers', 'founder', 'founders', 'ahmad', 'tareq', 'who runs', 'leadership', 'team members', 'director',
      'المؤسس', 'مؤسسين', 'المنظمين', 'احمد الناظر', 'طارق', 'الادارة', 'مين بدير', 'مين ماسك')
  ) {
    return {
      content:
        "🏛️ **TEDxAmman Leadership & Founders:**<br/><br/>" +
        "• **Ahmad Al-Nazer** — *Managing Director & Founder* · <a href='mailto:a.alnazer@tedxamman.org' class='text-ted-red font-bold hover:underline'>a.alnazer@tedxamman.org</a><br/>" +
        "• **Tareq Sarayji** — *Executive Director & Founder* · <a href='mailto:t.sarayji@tedxamman.org' class='text-ted-red font-bold hover:underline'>t.sarayji@tedxamman.org</a><br/><br/>" +
        "*(باللغة العربية: **أحمد الناظر** — المدير الإداري والمؤسس، و**طارق السرايجي** — المدير التنفيذي والمؤسس)*.<br/><br/>" +
        "For the wider organizing team, visit our <a href='/ourteam' class='text-ted-red font-bold hover:underline'>Our Team page</a>.",
      category: 'team',
      quickActions: [
        { label: '👥 View Full Organizing Tree', url: '/ourteam' },
        { label: '🚀 Apply to Join 2027 Team', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 12. Sponsorship Packages & Partner Benefits
  // ──────────────────────────────────────────────────────────────────────────
  if (has('sponsor', 'sponsorship', 'partner', 'partnership', 'collaborate', 'brand', 'sponsor speak', 'can sponsor', 'sponsor benefits', 'packages', 'vip sponsor', 'premium sponsor', 'official sponsor', 'supporting sponsor', 'community sponsor', 'رعاية', 'رعاة', 'شريك', 'شراكة', 'تسويق', 'مزايا الرعاية', 'حزم الرعاية')) {
    return {
      content:
        "🤝 **Sponsorship & Partnerships at TEDxAmman:**<br/><br/>" +
        "Align your organization with the **largest TEDx conference in the MENA region** — held under the **Royal Patronage of HRH Princess Sumaya bint El Hassan** — reaching 4,000+ top-tier executives, entrepreneurs, innovators, and creatives.<br/><br/>" +
        "**🌟 The 5 Sponsorship Tiers:**<br/><br/>" +

        "**1. 🥇 Exclusive Title Sponsor**<br/>" +
        "• The absolute top-tier partnership — exclusive rights across the entire event.<br/>" +
        "• **Exclusive branding** at the Odeon Theatre VIP Lounge + premium placement on all mega screens and event materials.<br/>" +
        "• Premium website & social media positioning, dedicated posts, press release, booklet.<br/>" +
        "• Brand presence at *'The Afters'* exclusive corporate gala, VIP table for 10 guests with host acknowledgment.<br/>" +
        "• 360° Collaboration Campaign, 15 VIP tickets + 10 front-row seats.<br/>" +
        "• Activation Booth Size: **9×3 SQM** at Hashemite Square.<br/>" +
        "• Media: 3+ International Press Releases, 4+ Regional, 6+ Local, CEO video message, 6 UGC videos, 14 social media posts, 8 digital billboard spots.<br/><br/>" +

        "**2. 🥈 Industry Exclusive Sponsor**<br/>" +
        "• One sponsor per industry category — exclusive rights in your sector.<br/>" +
        "• Prominent activation at Hashemite Square + mega screen presence.<br/>" +
        "• Industry-exclusive acknowledgment, social media features, press inclusion.<br/>" +
        "• VIP networking co-hosting at *'The Afters'*, 8 front-row tickets + 6 VIP invitations.<br/>" +
        "• Activation Booth Size: **7×3 SQM**.<br/>" +
        "• Media: 1+ International PR, 2+ Regional, 4+ Local, CEO video message, 3 UGC videos, 8 social media posts, 6 digital billboard spots.<br/><br/>" +

        "**3. 🥉 Official Sponsor**<br/>" +
        "• Exhibition booth at Hashemite Square + mega screen + printed materials presence.<br/>" +
        "• Social media mentions, select press inclusion, post-event acknowledgment.<br/>" +
        "• Engagement booth + logo at *'The Afters'*, 6 front-row tickets + 4 VIP invitations.<br/>" +
        "• Activation Booth Size: **4×3 SQM**.<br/>" +
        "• Media: 1+ Regional PR, 2+ Local, 2 UGC videos, 6 social media posts, 3 digital billboard spots.<br/><br/>" +

        "**4. Supporting Sponsor**<br/>" +
        "• Logo in event materials and recognition screens.<br/>" +
        "• Post-event marketing mentions and impact report inclusion.<br/>" +
        "• General acknowledgment at Hashemite Square, 2 front-row tickets + 2 VIP invitations.<br/>" +
        "• Media: 1+ Local PR, 1 UGC video, 4 social media posts, 1 digital billboard spot.<br/><br/>" +

        "**5. Community Sponsor**<br/>" +
        "• Website logo under community supporters + post-event material mention.<br/>" +
        "• Inclusion in general sponsor appreciation social media post.<br/><br/>" +

        "⚠️ **Important — TED Guidelines on Speaking:**<br/>" +
        "Under TED's strict non-commercial rules, **stage speaking slots cannot be purchased or sponsored**. All speakers are curated purely on merit and idea quality. Sponsors receive premier brand presence, networking access, and experiential integration — but the stage remains entirely independent.<br/><br/>" +

        "📬 **Request a Custom Partnership Proposal:**<br/>" +
        "Contact our partnership team directly at <a href='mailto:sponsorship@tedxamman.org' class='text-ted-red font-bold hover:underline'>sponsorship@tedxamman.org</a>.",
      category: 'sponsors',
      quickActions: [
        { label: '📨 Email sponsorship@tedxamman.org', url: 'mailto:sponsorship@tedxamman.org', isExternal: true },
        { label: '💼 View Sponsorship Overview', url: '/sponsors' },
        { label: '📱 WhatsApp +962 7 9049 2074', url: 'https://api.whatsapp.com/send/?phone=96279492074', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 12.5. The Afters — VIP Corporate Gala
  // ──────────────────────────────────────────────────────────────────────────
  if (has('afters', 'gala', 'vip event', 'after party', 'networking gala', 'corporate gala', 'حفلة', 'السهرة')) {
    return {
      content:
        "✨ **The Afters — TEDxAmman VIP Corporate Gala:**<br/><br/>" +
        "Following the main conference, TEDxAmman hosts **The Afters** — an exclusive networking gala designed for meaningful connections.<br/><br/>" +
        "• **Features:** Networking opportunities, interactive Q&A sessions with speakers, gourmet dining, and live entertainment.<br/>" +
        "• **Exclusively for:** TEDxAmman speakers, VIP ticket holders, and premium sponsors.<br/>" +
        "• **Purpose:** To foster meaningful connections and provide high-touch access to thought leaders in an intimate setting.<br/><br/>" +
        "Access to The Afters is included in **Exclusive Title Sponsor** (VIP table for 10), **Industry Exclusive** (6 VIP invitations), and **Official Sponsor** tiers (4 VIP invitations).",
      category: 'conference',
      quickActions: [
        { label: '🤝 Sponsorship Packages', onClickPrompt: 'What sponsorship packages and benefits does TEDxAmman 2027 offer?' },
        { label: '📨 Email sponsorship@tedxamman.org', url: 'mailto:sponsorship@tedxamman.org', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 13. Sponsor Value Proposition & Why Partner
  // ──────────────────────────────────────────────────────────────────────────
  if (has('value proposition', 'why sponsor', 'roi', 'return', 'brand benefit', 'why partner', 'لماذا ترعى', 'فائدة الرعاية')) {
    return {
      content:
        "🌟 **Why Sponsor TEDxAmman? Our Value Proposition:**<br/><br/>" +
        "• **Top-Tier Audience:** A lineup of international, regional, and local CEOs, innovators, and decision-makers from tech, finance, healthcare, media, and more across 4,000+ attendees.<br/>" +
        "• **Brand Visibility:** Prominent mention on event materials, social media campaigns, digital billboards, and physical signage at all three event venues.<br/>" +
        "• **Experiential Marketing:** Dedicated activation booth space for interactive brand experiences, product sampling, and branded installations at Hashemite Square (opens 4 hours before the conference).<br/>" +
        "• **Content Opportunities:** Sponsor-curated mini-workshops, interviews, or panel discussions (within TED guidelines), UGC video content, influencer mentions.<br/>" +
        "• **Exclusive Networking:** VIP lounge access, networking sessions, and speaker engagement opportunities at The Afters corporate gala.<br/>" +
        "• **Lasting Digital Reach:** Recognition in post-event video content on YouTube. Selected talks appear on the global TEDx YouTube channel reaching millions worldwide — and remain accessible long-term.<br/>" +
        "• **International Press:** Up to 3+ international, 4+ regional, and 6+ local press releases (Exclusive tier).<br/><br/>" +
        "**Past Partners (2025):** INGOT Financial Brokers, PSUT, Mercedes-Benz, Smart, Signia by Hilton, Uncle Osaka, Taatheer, and more.",
      category: 'sponsors',
      quickActions: [
        { label: '📨 Request Partnership Deck', url: 'mailto:sponsorship@tedxamman.org', isExternal: true },
        { label: '💼 Sponsors Overview Page', url: '/sponsors' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 14. General 2025 Talks Catalog & Speakers List
  // ──────────────────────────────────────────────────────────────────────────
  if (has('past talks', 'all talks', 'talks catalog', 'all speakers', '2025 conference', 'legacy', 'خطابات', 'ارشيف', 'كل المتحدثين', 'كلمات 2025')) {
    return {
      content:
        "🎬 **TEDxAmman 2025 Talks Catalog — 14 World-Class Talks:**<br/><br/>" +
        "**Main Stage Keynotes (Roman Theatre — October 4, 2025):**<br/>" +
        "• **Moataz Mashal** — *The Why Leading The Whys* (Entrepreneur, CEO Al Barakah Holding, Author *Sagher Aglak*)<br/>" +
        "• **Noor Naem (Noor Stars)** — *When Life Stops You: Finding Your Why Again* (30M+ followers, Forbes 30 Under 30)<br/>" +
        "• **Rawaa Aljallad** — *Why Do We Create?* (Tech Content Creator & Storyteller)<br/>" +
        "• **Noor Sweid** — *Finding Our Way Back to Why* (Founder, Global Ventures; Forbes Top 50 Women in Tech)<br/>" +
        "• **Qasem Elhato (Ibn Hattuta)** — *Does Travel Spark Curiosity?* (11M+ followers, 100+ countries, Forbes 30 Under 30)<br/>" +
        "• **Prof. Saifur Rahman** — *Curiosity and Resilience Can Change Your Life* (2023 IEEE President & CEO)<br/><br/>" +
        "**TED Global Idea Search Talks (10 finalists, 8 talks published):**<br/>" +
        "• Ahmad Aburob · Reema Darras · Salah Hamed · Dina Halaseh · Nelly Attar *(Winner → TED Vancouver 2026)* · Paris Norriss · Tala Al Kurd · Ibrahim Aburajab.<br/><br/>" +
        "Watch all 14 talks: <a href='/legacy#talks' class='text-ted-red font-bold hover:underline'>TEDxAmman 2025 talks</a>.",
      category: 'about',
      quickActions: [
        { label: '🎬 Watch All 14 Talks', url: '/legacy#talks' },
        { label: '🏛️ TEDxAmman 2025', url: '/legacy' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 15. Special 2025 Event Features & Entertainment
  // ──────────────────────────────────────────────────────────────────────────
  if (has('autostrad', 'band', 'music', 'performance', 'violin', 'entertainment', 'light show', 'a night of lights', 'mc', 'host', 'rateel', 'baghdadi', 'موسيقى', 'عرض', 'اضواء')) {
    return {
      content:
        "🎵 **TEDxAmman 2025 — Special Entertainment & Highlights:**<br/><br/>" +
        "**Special Musical Performances:**<br/>" +
        "• **Autostrad** — the iconic Jordanian indie band, performing their signature blend of rock, reggae, funk, and Latin rhythms with candid lyrics in local dialect.<br/>" +
        "• **Live Violin Performance** — by a renowned Jordanian artist, bringing elegance and emotion to the stage.<br/><br/>" +
        "**A Night of Lights & Ideas:**<br/>" +
        "The Roman Theatre was transformed with a spectacular light and color show illuminating its 2,000-year-old stone walls — merging ancient heritage with modern creativity under Amman's open sky.<br/><br/>" +
        "**Master of Ceremonies:**<br/>" +
        "• **Abdullah Al-Baghdadi** — Award-winning TV presenter, recipient of international awards from the New York Film Festival and Cannes Short Film Festival. Known as 'The Voice Behind Voices' and TEDx speaker coach across three editions.<br/>" +
        "• **Rateel Al-Shehri** — The youngest MC to host a TEDx stage. A Saudi podcaster hosting *Rateel Alpha Talk* on youth leadership, sustainability and digital well-being.",
      category: 'conference',
      quickActions: [
        { label: '📸 View 2025 Media Gallery', url: '/media' },
        { label: '📜 TEDxAmman 2025', url: '/legacy' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 16. Individual Speakers — Main Stage
  // ──────────────────────────────────────────────────────────────────────────
  if (has('moataz', 'mashal', 'معتز', 'مشعل')) {
    return {
      content:
        "🌟 **Moataz Mashal** — *Life & Business Strategist, Entrepreneur & Best-Selling Author*<br/><br/>" +
        "CEO of Al Barakah Investment Holding Group for 12+ years, leading 20 companies with 8,000+ employees. Founder of Taatheer Investments. Author of the bestseller *Sagher Aqlak*. International speaker who inspires millions through viral content and live events.<br/><br/>" +
        "🎤 **Talk:** *The Why Leading The Whys*<br/>" +
        "Explores the three inner 'whys' — comfort, ego, and meaning — that compete to guide daily decisions.<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=TNUDbguZfBQ' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=TNUDbguZfBQ', isExternal: true }]
    };
  }

  if (has('noor naem', 'noor stars', 'نور ستارز', 'نور نعيم')) {
    return {
      content:
        "🌟 **Noor Naem (Noor Stars)** — *Influential Creator & Entrepreneur*<br/><br/>" +
        "First Middle Eastern YouTuber to surpass 21.8M subscribers. Instagram: 17.4M, TikTok: 12M, Snapchat: 4.5M. Forbes 30 Under 30, Nickelodeon Kids' Choice Award, Arab Woman of the Year. Featured in Forbes ME, Vogue Arabia, and Cosmopolitan.<br/><br/>" +
        "🎤 **Talk:** *When Life Stops You: Finding Your Why Again*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=85PXPNymwvU' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=85PXPNymwvU', isExternal: true }]
    };
  }

  if (has('rawaa', 'aljallad', 'jallad', 'روعة', 'الجلاد')) {
    return {
      content:
        "🌟 **Rawaa Aljallad** — *Tech Content Creator & Storyteller*<br/><br/>" +
        "Simplifies technology through passion for storytelling — making tech accessible, inspiring, and useful for everyone.<br/><br/>" +
        "🎤 **Talk:** *Why Do We Create?*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=nFRAs6u25Vw' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=nFRAs6u25Vw', isExternal: true }]
    };
  }

  if (has('noor sweid', 'sweid', 'نور سويد', 'global ventures')) {
    return {
      content:
        "🌟 **Noor Sweid** — *Founder & Managing Partner of Global Ventures*<br/><br/>" +
        "One of the Middle East's leading venture capital firms. MIT Sloan alumna, Young Global Leader, judge on Shark Tank Dubai. Named Forbes 'World's Top 50 Women in Tech' and 'Middle East's Top Venture Capitalists'. Former CIO of Dubai Future Foundation.<br/><br/>" +
        "🎤 **Talk:** *Finding Our Way Back to Why*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=sbUxoj4PPm0' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=sbUxoj4PPm0', isExternal: true }]
    };
  }

  if (has('qasem', 'kasem', 'hato', 'ibn hattuta', 'ibnhattuta', 'قاسم', 'ابن حتوتة')) {
    return {
      content:
        "🌟 **Qasem Elhato (Ibn Hattuta)** — *Travel Storyteller & Creator*<br/><br/>" +
        "Journeyed through 100+ countries. 2.3M Instagram followers, 3.08M YouTube subscribers. Forbes ME Instagram U30, Forbes 30 Under 30.<br/><br/>" +
        "🎤 **Talk:** *Does Travel Spark Curiosity?*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=W3p2SPgVCr4' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=W3p2SPgVCr4', isExternal: true }]
    };
  }

  if (has('saifur', 'rahman', 'ieee', 'سيف الرحمن')) {
    return {
      content:
        "🌟 **Prof. Saifur Rahman** — *2023 IEEE President & CEO*<br/><br/>" +
        "IEEE Millennium Medal winner. Founding Director of Virginia Tech's Advanced Research Institute. Leading expert in sustainable energy systems. Editor-in-chief of top IEEE publications.<br/><br/>" +
        "🎤 **Talk:** *Curiosity and Resilience Can Change Your Life*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=okvcLbpXLi8' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=okvcLbpXLi8', isExternal: true }]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 17. Individual Speakers — TED Global Idea Search
  // ──────────────────────────────────────────────────────────────────────────
  if (has('aburob', 'احمد ابو الرب', 'ابو الرب', 'content factory')) {
    return {
      content:
        "🌟 **Ahmad Aburob** — *YouTuber & CEO of The Content Factory (10M+ Subscribers)*<br/><br/>" +
        "Middle Eastern Social Media Star, 2022 People's Choice Awards. Blends humor, storytelling, and science into cinematic content. TED Global Idea Search participant at TEDxAmman 2025.<br/><br/>" +
        "🎤 **Talk:** *How I Learned to Defeat My Ego*<br/><br/>" +
        "<a href='https://youtu.be/pfM-Z64F5SE?si=t47b5Q1w4efza3Z1' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/pfM-Z64F5SE?si=t47b5Q1w4efza3Z1', isExternal: true }]
    };
  }

  if (has('reema', 'darras', 'ريما', 'دراس')) {
    return {
      content:
        "🌟 **Reema Darras** — *Keynote Speaker & Emotional Intelligence Coach*<br/><br/>" +
        "Leadership expert specializing in human-centered AI transformation, resilience, and multicultural team leadership. 10+ years working with leaders in tech.<br/><br/>" +
        "🎤 **Talk:** *Redefining Resilience Beyond the Boardroom*<br/><br/>" +
        "<a href='https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum', isExternal: true }]
    };
  }

  if (has('salah', 'hamed', 'basha media', 'صلاح', 'حامد')) {
    return {
      content:
        "🌟 **Salah Hamed** — *CEO of Basha Media Productions*<br/><br/>" +
        "Built one of the Arab world's premier tech media platforms. Known for making technology storytelling engaging and accessible at massive scale.<br/><br/>" +
        "🎤 **Talk:** *How a 10-Second Ringtone Changed My Life*<br/><br/>" +
        "<a href='https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m', isExternal: true }]
    };
  }

  if (has('dina', 'halaseh', 'دينا', 'حلاسة', 'brain trainer', 'brain training')) {
    return {
      content:
        "🌟 **Dina Halaseh** — *Educational Psychologist & Brain Trainer*<br/><br/>" +
        "Founder of a brain training center in Jordan, consultant for centers in Saudi Arabia. Decade of experience transforming students once labeled 'slow' by strengthening cognitive skills, attention, memory, reasoning, and processing speed.<br/><br/>" +
        "🎤 **Talk:** *Train Your Brain To Get Smarter*<br/><br/>" +
        "<a href='https://youtu.be/GfzHjubCN7s?si=ADy6J7cvRhJVu-n-' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/GfzHjubCN7s?si=ADy6J7cvRhJVu-n-', isExternal: true }]
    };
  }

  if (has('nelly', 'attar', 'نيلي', 'عطار', 'move studio', 'mountaineer', 'k2', 'everest')) {
    return {
      content:
        "🌟 **Nelly Attar** — *🏆 TED Global Idea Search 2025 Winner*<br/><br/>" +
        "Lebanese-Saudi mountaineer, entrepreneur, and pioneer for women in sports. Guinness World Record holder. Laureus Sporting Moment Award winner. Founder of MOVE — Saudi Arabia's first dance studio. Summited Everest, K2, and the world's five highest peaks.<br/><br/>" +
        "🎤 **Talk:** *How Far Are You Willing to Go?*<br/><br/>" +
        "🏆 **TED Global Idea Search Winner:** Nelly won the Global Idea Search at TEDxAmman 2025 and was selected to speak at the giant **TED 2026 conference in Vancouver, Canada** — a historic first for the entire MENA region!<br/><br/>" +
        "<a href='https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [
        { label: '▶ Watch Talk', url: 'https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ', isExternal: true },
        { label: '🌍 About Global Idea Search', onClickPrompt: 'Tell me about the TED Global Idea Search at TEDxAmman.' }
      ]
    };
  }

  if (has('paris', 'norriss', 'grit code', 'باريس', 'نوريس', 'pacific ocean', 'pacific row')) {
    return {
      content:
        "🌟 **Paris Norriss** — *Explorer, Filmmaker & Creator of 'The Grit Code'*<br/><br/>" +
        "Ran 7 marathons across 7 continents in 5 days. Rowed 4,800 km across the Pacific Ocean. Filmmaker of *Guy in the Sky*, exploring ancient civilizations.<br/><br/>" +
        "🎤 **Talk:** *The Grit Code*<br/><br/>" +
        "<a href='https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI', isExternal: true }]
    };
  }

  if (has('tala', 'kurd', 'تالا', 'الكرد', 'mental health', 'psychotherapist')) {
    return {
      content:
        "🌟 **Tala Al Kurd** — *Psychotherapist & Mental Health Advocate*<br/><br/>" +
        "Head of Psychological Services at a leading institution in Jordan. 20+ years in mental health, breaking stigma, promoting wellbeing, and advancing sustainability through dialogue.<br/><br/>" +
        "🎤 **Talk:** *Reclaiming Our Mental Health Roots*<br/><br/>" +
        "<a href='https://www.youtube.com/watch?v=H0VRzyFQgY8' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://www.youtube.com/watch?v=H0VRzyFQgY8', isExternal: true }]
    };
  }

  if (has('ibrahim', 'aburajab', 'ابراهيم', 'ابو رجب')) {
    return {
      content:
        "🌟 **Ibrahim Aburajab** — *Technology Builder & Entrepreneur*<br/><br/>" +
        "Explores how digital platforms empower local artisans, beekeepers, and cultural guides to share their crafts and stories globally.<br/><br/>" +
        "🎤 **Talk:** *Impact Through Technology*<br/><br/>" +
        "<a href='https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>▶ Watch on YouTube</a>",
      category: 'speakers',
      quickActions: [{ label: '▶ Watch Talk', url: 'https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp', isExternal: true }]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 18. Logistics — Dress Code, Accessibility, Language, Food
  // ──────────────────────────────────────────────────────────────────────────
  if (has('dress code', 'what to wear', 'attire', 'clothing', 'لباس', 'شو البس', 'ملابس')) {
    return {
      content:
        "👔 **Recommended Dress Code:**<br/><br/>" +
        "• **Attire:** Smart Casual.<br/>" +
        "• **Comfort Tip:** TEDxAmman conferences feature open-air seating at historic amphitheatre settings — bring a light jacket for comfortable evening sessions.<br/>" +
        "• **Footwear:** Comfortable shoes recommended for heritage stone steps and plaza activations.",
      category: 'conference',
      quickActions: [
        { label: '🏛️ Venue Details', url: '/location' },
        { label: '❓ FAQ Page', url: '/faq' }
      ]
    };
  }

  if (has('accessibility', 'wheelchair', 'special needs', 'disabled', 'ذوي الاحتياجات', 'كرسي متحرك')) {
    return {
      content:
        "♿ **Accessibility & Special Assistance:**<br/><br/>" +
        "• Step-free wheelchair access routes and designated accessible seating.<br/>" +
        "• Dedicated on-site attendee assistance team.<br/><br/>" +
        "For specific arrangements, contact: <a href='mailto:contact@tedxamman.org' class='text-ted-red font-bold hover:underline'>contact@tedxamman.org</a>",
      category: 'conference',
      quickActions: [{ label: '📬 Contact Us', url: 'mailto:contact@tedxamman.org', isExternal: true }]
    };
  }

  if (has('language', 'arabic', 'english', 'translation', 'subtitles', 'لغة', 'مترجم', 'عربي', 'انجليزي')) {
    return {
      content:
        "🌐 **Conference Languages:**<br/><br/>" +
        "• Talks at TEDxAmman are delivered in both **Arabic and English** by diverse regional and global thought leaders.<br/>" +
        "• All published talks on YouTube feature multilingual subtitles.",
      category: 'conference',
      quickActions: [{ label: '🎬 Watch Talks', url: '/legacy#talks' }]
    };
  }

  if (has('food', 'drinks', 'coffee', 'trucks', 'lunch', 'dinner', 'اكل', 'طعام', 'قهوة')) {
    return {
      content:
        "☕ **Food & Refreshment Experience:**<br/><br/>" +
        "• Curated gourmet food trucks, specialty coffee stations, artisan mocktails, and water stations throughout the venue plaza.<br/>" +
        "• The Afters corporate gala features gourmet dining for VIPs and premium sponsors.<br/>" +
        "• Generous networking breaks at Hashemite Square for connections with speakers and partners.",
      category: 'conference',
      quickActions: [{ label: '🏛️ Experience Overview', url: '/about' }]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 19. Tickets & Registration
  // ──────────────────────────────────────────────────────────────────────────
  if (has('ticket', 'tickets', 'price', 'cost', 'buy', 'register', 'pass', 'seat', 'front seater', 'vip ticket', 'تذاكر', 'تذكرة', 'شراء', 'حجز', 'سعر')) {
    return {
      content:
        "🎟️ **TEDxAmman 2027 Ticket Status:**<br/><br/>" +
        "Official ticket registration for TEDxAmman 2027 will open closer to the conference date.<br/><br/>" +
        "🔔 Join our notification waitlist on the <a href='/tickets' class='text-ted-red font-bold hover:underline'>Tickets page</a> or follow <a href='https://www.instagram.com/tedx_amman/' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>@tedx_amman</a> to be first to know when tickets open.",
      category: 'tickets',
      quickActions: [
        { label: '🎟️ Tickets & Waitlist Page', url: '/tickets' },
        { label: '📸 Follow on Instagram', url: 'https://www.instagram.com/tedx_amman/', isExternal: true }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 20. Official Channels & Contacts
  // ──────────────────────────────────────────────────────────────────────────
  // Pure links/social — guarded so 'contact agent' flows to escalation above
  if (
    !isEscalationRequest &&
    has('link', 'links', 'social', 'instagram', 'website', 'phone', 'whatsapp', 'official email', 'how to reach', 'روابط', 'تواصل', 'انستغرام', 'واتساب', 'ايميل')
  ) {
    return {
      content:
        "🌐 **Official TEDxAmman Contacts & Links:**<br/><br/>" +
        "• **Website:** <a href='https://tedxamman.org/' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>tedxamman.org</a><br/>" +
        "• **Instagram:** <a href='https://www.instagram.com/tedx_amman/' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>@tedx_amman</a><br/>" +
        "• **Facebook:** <a href='https://web.facebook.com/TEDxAmman/' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>facebook.com/TEDxAmman</a><br/>" +
        "• **2027 Team Application:** <a href='https://forms.gle/Sgt3xfvMjXngimydA' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>Google Form</a><br/>" +
        "• **Linktree:** <a href='https://linktr.ee/tedx_amman' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>linktr.ee/tedx_amman</a><br/>" +
        "• **General Inquiries:** <a href='mailto:contact@tedxamman.org' class='text-ted-red font-bold hover:underline'>contact@tedxamman.org</a><br/>" +
        "• **Sponsorships:** <a href='mailto:sponsorship@tedxamman.org' class='text-ted-red font-bold hover:underline'>sponsorship@tedxamman.org</a><br/>" +
        "• **Management:** <a href='mailto:management@tedxamman.org' class='text-ted-red font-bold hover:underline'>management@tedxamman.org</a><br/>" +
        "• **WhatsApp:** <a href='https://api.whatsapp.com/send/?phone=96279492074' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>+962 7 9049 2074</a>",
      category: 'general',
      quickActions: [
        { label: '📸 Instagram', url: 'https://www.instagram.com/tedx_amman/', isExternal: true },
        { label: '📘 Facebook', url: 'https://web.facebook.com/TEDxAmman/', isExternal: true },
        { label: '🌐 Linktree Portal', url: 'https://linktr.ee/tedx_amman', isExternal: true },
        { label: '🚀 Join 2027 Team Form', url: 'https://forms.gle/Sgt3xfvMjXngimydA', isExternal: true },
        { label: '📬 Contact Page', url: '/contact' }
      ]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 21. Tech Architecture
  // ──────────────────────────────────────────────────────────────────────────
  if (has('tech stack', 'technology', 'netlify', 'supabase', 'built with', 'framework', 'database', 'كود', 'تقنية')) {
    return {
      content:
        "⚡ **TEDxAmman Digital Platform Tech Stack:**<br/><br/>" +
        "• **Hosting:** Netlify Edge Network & Serverless Functions.<br/>" +
        "• **Database:** Supabase Postgres with Row-Level Security.<br/>" +
        "• **Frontend:** React 18, TypeScript, Vite, TailwindCSS, Framer Motion.<br/>" +
        "• **AI Agent Engine:** Real-time verified knowledge base with NLP intent matching and multi-step reasoning.",
      category: 'about',
      quickActions: [{ label: '🏛️ TEDxAmman Home', url: '/' }]
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 22. Default Intelligent Fallback
  // ──────────────────────────────────────────────────────────────────────────
  return {
    content:
      "I'm here to help with anything about **TEDxAmman**! Here are our most popular resources:<br/><br/>" +
      "• 🚀 **Join 2027 Team:** <a href='https://forms.gle/Sgt3xfvMjXngimydA' target='_blank' rel='noopener noreferrer' class='text-ted-red font-bold hover:underline'>Core Organizing Team Application</a><br/>" +
      "• 🎤 **Speaker Nominations:** Email <a href='mailto:contact@tedxamman.org' class='text-ted-red font-bold hover:underline'>contact@tedxamman.org</a> or use <a href='/nominate' class='text-ted-red font-bold hover:underline'>/nominate</a><br/>" +
      "• 🤝 **Sponsorship:** <a href='mailto:sponsorship@tedxamman.org' class='text-ted-red font-bold hover:underline'>sponsorship@tedxamman.org</a><br/>" +
      "• 🎬 **2025 Talks (14 total):** <a href='/legacy#talks' class='text-ted-red font-bold hover:underline'>TEDxAmman 2025 talks</a><br/>" +
      "• 👥 **Leadership & Team:** <a href='/ourteam' class='text-ted-red font-bold hover:underline'>Meet Ahmad, Tareq and the Team</a><br/>" +
      "• 📅 **TEDxAmman 2027:** Beyond Why — planned for 10 July 2027 in Amman, Jordan.<br/>" +
      "• 🌍 **Global Idea Search:** Nelly Attar won & spoke at **TED 2026 Vancouver**!<br/>" +
      "• 👤 **Speak to Management:** Click below to transfer your inquiry.",
    category: 'general',
    quickActions: [
      { label: '🚀 Apply to Join 2027 Team', onClickPrompt: 'How can I apply to join the TEDxAmman 2027 organizing team?' },
      { label: '🤝 Sponsorship Packages', onClickPrompt: 'What sponsorship packages and benefits does TEDxAmman 2027 offer?' },
      { label: '🎬 Watch Past Talks', url: '/legacy#talks' },
      { label: '📨 Transfer to Management', onClickPrompt: 'Please transfer my conversation to TEDxAmman management.' }
    ]
  };
};

/** Use current public settings for conference facts instead of stale static answers. */
export const getConferenceResponse = (question: string, site?: ChatbotSiteContext): ExtendedChatbotResponse | null => {
  if (generateBaseResponse(question).autoEscalate) return null;
  if (!site) return null;
  if (site.conferenceYear === 2027) site = withPublished2027Content({ ...site, activeEdition: '2027' });
  const q = question.toLowerCase();
  if (!/\b(theme|pillars?|beyond why|conference date|event date|venue|location|expected attendance|programme|program|afters|gala|impact)\b|when (is|will|does).*?(conference|tedx|event)|where (is|will|does).*?(conference|tedx|event)|محاور|موضوع المؤتمر|مكان المؤتمر|موعد المؤتمر/.test(q)) return null;
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const planned = site.conferenceYear === 2027 && site.themeName.trim().toUpperCase() === 'BEYOND WHY';
  const english = `<strong>TEDxAmman ${site.conferenceYear} — ${escape(site.themeName)}</strong><br/><br/>${escape(site.themeDetails).replace(/\n/g, '<br/>')}${planned && /\b(programme|program|afters|gala|impact)\b/.test(q) ? `<br/><br/>${escape(/afters|gala/.test(q) ? EVENT_2027.afters : /impact/.test(q) ? EVENT_2027.impact : EVENT_2027.programme)}` : ''}<br/><br/>${escape(site.conferenceDateLabel)}<br/>${planned ? 'Planned venues' : 'Venue'}: ${escape(site.venueName)}${planned ? '<br/>4,000+ expected attendees. Date and venues remain subject to confirmation. Programme and speakers will be announced separately.' : ''}`;
  const arabic = `<strong>TEDxAmman ${site.conferenceYear} — ${escape(site.themeName)}</strong><br/><br/>${planned ? `المحاور: الشباب والسلام والأمن (المحور الرئيسي)، الذكاء الاصطناعي والتكنولوجيا والمستقبل، والهوية والرفاه والمجتمع.<br/>التاريخ: ${escape(site.conferenceDateLabel)}. الأماكن المخططة: ${escape(site.venueName)}.<br/>الحضور المتوقع: أكثر من 4,000 شخص. التاريخ والأماكن قيد التأكيد. سيُعلن البرنامج والمتحدثون لاحقاً.` : escape(site.themeDetails)}`;
  return { content: /[\u0600-\u06ff]/.test(question) ? arabic : english, category: 'conference', quickActions: [{ label: 'Explore the theme', url: '/theme' }, { label: 'Planned venue information', url: '/location' }] };
};

export const generateResponse = (question: string, site?: ChatbotSiteContext): ExtendedChatbotResponse => {
  return getConferenceResponse(question, site) || generateBaseResponse(question);
};
