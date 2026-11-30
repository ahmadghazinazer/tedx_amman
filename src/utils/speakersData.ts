import saifurImage from '../../assets/saifur.jpg?optimized';
import rawaaImage from '../../assets/rawaa.jpg?optimized';
import moatazImage from '../../assets/motaz.jpg?optimized';

import kasemImage from '../../assets/ibnhatuta.jpg?optimized';
import noorSweidImage from '../../assets/noursweid.jpg?optimized';
import noorNaemImage from '../../assets/noorstars.jpg?optimized';
import adamWaheedImage from '../../assets/adam.jpg?optimized';

interface TalkInfo {
  title: string;
  description: string;
  language: string;
  topic: string;
  tags: string[];
}

export interface Speaker {
  id: number;
  name: string;
  title: string;
  image: string;
  isRevealed: boolean;
  description: string;
  website?: string;
  videoUrl?: string;
  revealDate: Date;
  talk?: TalkInfo;
}

const mainSpeakers: Speaker[] = [
  {
    id: 7,
    name: "Saifur Rahman",
    title: "2023 IEEE President & CEO | Professor and Founding Director, Virginia Tech Advanced Research Institute",
    image: saifurImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=okvcLbpXLi8",
    description: `Professor Saifur Rahman is the founding director of the Advanced Research Institute and the Center for Energy and the Global Environmet at Virginia Tech, USA where he is the Joseph R. Loring professor of electrical and computer engineering. He also directs the Center for Energy and the Global Environment. He is a Life Fellow of the IEEE and an IEEE Millennium Medal winner.  He was the 2023 IEEE President & CEO and was the president of the IEEE Power and Energy Society (PES) for 2018 and 2019. He is the founding editor-in-chief of the IEEE Electrification Magazine and the IEEE Transactions on Sustainable Energy. He has conducted several energy efficiency, blockchain and sensor integration projects for Duke Energy, Tokyo Electric Power Company, the US National Science Foundation, the US Department of Defense, the US Department of Energy and the State of Virginia. He has a PhD in electrical engineering from Virginia Tech.`,
    website: "https://www.linkedin.com/in/saifur-rahman-vt/",
    revealDate: new Date(Date.now() - 86400000),
    talk: {
      title: "Curiosity and Resilience Can Change Your Life",
      description: "Growing up in Dhaka shaped the way Saifur Rahman learned to face setbacks, stay curious, and keep building toward bigger goals. Now a professor and former IEEE President, he shares how everyday moments of resilience and curiosity can become the fuel for leadership and meaningful impact. This talk invites you to look at your own story and recognize the inspiration that may already be there.",
      language: "English",
      topic: "Life",
      tags: ["Achievement", "Compassion", "Goal-setting", "Passion", "Positive Thinking"],
    },
  },
  {
    id: 5,
    name: "Noor Sweid",
    title: "Entrepreneur, Founder of Global Ventures, Forbes Top 50 Women in Tech, Lecturer at MIT, INSEAD, Stanford and LBS",
    image: noorSweidImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=sbUxoj4PPm0",
    description: `Noor is the Founder and Managing Partner of Global Ventures, a leading venture capital firm based in the UAE, investing across the Middle East and Africa (currently deploying from Fund III). Prior to launching Global Ventures in 2018, Noor was the Chief Investment Officer at The Dubai Future Foundation. Before her tenure at DFF, she successfully scaled two companies. The first was Depa, initially her family business and ultimately the world's largest interior company, which she listed on the LSE and NASDAQ in April 2008 in a billion-dollar IPO. The second company was ZenYoga, the region’s first yoga studio, which became the largest yoga and wellness chain, and which she exited to a PE firm in 2014. \n\nNoor is frequently featured as an authoritative voice on venture capital in the region by Bloomberg, CNN, and Forbes. She has appeared on the covers of Entrepreneur ME and Womenpreneur ME and has been cited by Forbes as one of the "World's Top 50 Women in Tech" and “The Middle East’s Top Venture Capitalists.” She has also been recognized by Arabian Business as one of the "Top 100 Most Influential Arab Women" and is a judge on Shark Tank Dubai. She is an MIT Sloan 2005 alumni, Aspen Fellow, Kauffman Fellow and YGL. Noor is the author of the book, ‘Coming of Age: How Technology and Entrepreneurship are Changing the Face of MENA’, and is a strong advocate for founders in the region, helping them scale their businesses into global success stories.`,
    website: "https://www.linkedin.com/in/noor-sweid-4b5233",
    revealDate: new Date('2025-08-01T00:00:00'),
    talk: {
      title: "Finding Our Way Back to Why",
      description: "As we grow up, many of us stop asking the question that once came naturally: why. Entrepreneur and venture capital founder Noor Sweid explores how losing that habit can disconnect us from meaning, and how returning to it can bring clarity, strengthen leadership, and reignite purpose in our work and lives.",
      language: "English",
      topic: "Life",
      tags: ["Achievement", "Career", "Investment"],
    },
  },
  {
    id: 1,
    name: "Moataz Mashal",
    title: "Life and Business Strategist, Entrepreneur, International Speaker, and Best-Selling Author",
    image: moatazImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=TNUDbguZfBQ",
    description: `Moataz Mashal
a life and business strategist, entrepreneur, international speaker, and best-selling author
He began his professional journey in corporate banking before rising to executive leadership. For over 12 years, he served as the CEO of Al Barakah Investment Holding Group, one of the UAE’s largest investment groups, overseeing more than 20 companies across 8 sectors and managing a workforce of over 8,000 people.
Today, he is the Founder and CEO of Taatheer Investments, a multi-sector firm with ventures in media production, talent development, strategic advisory, fitness and wellness, and hospitality.
Driven by his purpose to be "the reason" behind lasting positive change, Moataz has reached millions through his viral social media content, bestselling book "Sagher Aglak", and through hosting life transformational events, retreats, and courses across the world.
As a father of three, a competitive triathlete and endurance equestrian, a corporate leader, and an Entrepreneur, Moataz brings a unique voice to personal and organizational development grounded in real experience, proven systems, and science-backed transformation.
With a powerful blend of diverse experience, a unique way of delivering ideas & strategies, Moataz has been established as one of the Arab world’s most influential Experts in the field of Personal and Corporate development.`,
    website: "https://moatazmashal.com/",
    revealDate: new Date('2025-05-10T00:00:00'),
    talk: {
      title: "The Why Leading The Whys",
      description: "Moataz Mashal challenges a common assumption: that procrastination is mainly about delaying tasks. He argues it is often something deeper, delaying life itself. In this talk, Moataz explores the idea that three inner “whys” compete to guide daily decisions. One pulls toward comfort, another pushes toward ego, and a quieter voice points toward meaning. He offers a simple, practical tool to help identify which “Why” is in control, and how shifting that inner leadership can change the direction of choices, habits, and ultimately a person’s sense of purpose. The core message is direct: the greatest danger is not having no “Why”, it is living by the wrong one.",
      language: "English",
      topic: "Life",
      tags: ["Consciousness", "Life Development", "Life Hack", "Motivation", "Psychology", "Purpose"],
    },
  },
  {
    id: 6,
    name: "Qasem Elhato (Ibn Hattuta)",
    title: "Travel Storyteller & Content Creator",
    image: kasemImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=W3p2SPgVCr4",
    description: `Qasem Elhato is a full-time traveler and content creator. He wrote his first travel blog in 2014, and since then has traveled to over 100 countries, amassing an audience of more than 11 million followers who watch his journeys around the world. Coming from a middle-class family and starting as a broke student with no background in media, Qasem defied the odds to become one of the top creators in the Middle East. His unique style of storytelling and adventure earned him a place on the Forbes 30 Under 30 list and numerous awards for his work. His goal is to make a Youtube documentary in every country in the world.`,
    website: "https://ibnhattuta.com",
    revealDate: new Date('2025-09-15T00:00:00'),
    talk: {
      title: "Does travel spark curiosity?",
      description: "Many people feel their curiosity fade as life gets busy and predictable. Travel storyteller and content creator Qasem Elhato, known as Ibn Hattuta, shares true moments from his journeys that helped him notice when curiosity disappeared and how he found it again. He offers a simple way to bring that sense of wonder back into everyday life.",
      language: "Arabic",
      topic: "Life",
      tags: ["Curiosity", "Dreams", "History", "Humor", "Ideas", "Travel"],
    },
  },
  {
    id: 4,
    name: "Rawaa Aljallad",
    title: "Content Creator & Technology Storyteller",
    image: rawaaImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=nFRAs6u25Vw",
    description: `Rawaa Aljallad is a content creator driven by a deep passion for storytelling, video editing, and making technology feel simple and human. She produces content that transforms complex tools and topics into practical, everyday tips anyone can benefit from. Her goal is to help people feel empowered by technology, not overwhelmed by it. Every piece of content she creates is rooted in curiosity, creativity, and the belief that the best way to teach is through stories people actually want to hear. Rawaa’s approach to content creation shows how technology can be made accessible and engaging for everyone, bridging the gap between complex innovations and everyday users.`,
    website: "https://www.instagram.com/rawaa.aljallad",
    revealDate: new Date('2025-05-01T00:00:00'),
    talk: {
      title: "Why Do We Create?",
      description: "In a world shaped by likes, trends, and algorithms, it is easy to lose sight of what creation is really for. Rawaa Aljallad reflects on how the meaning behind what we make has shifted over time, and shares personal stories that invite us to reconnect with intention and purpose. This talk is for anyone who wants their work, art, or everyday efforts to feel more honest and meaningful.",
      language: "Arabic",
      topic: "Life",
      tags: ["Achievement", "Art", "Internet", "Motivation", "Purpose"],
    },
  },
  {
    id: 2,
    name: "Noor Naem (Noor Stars)",
    title: "Influential Creator & Entrepreneur",
    image: noorNaemImage,
    isRevealed: true,
    videoUrl: "https://www.youtube.com/watch?v=85PXPNymwvU",
    description: `Noor Naem, also known as Noor Stars, is an influential Iraqi-American creator and entrepreneur followed by over 30 million people worldwide. She has built a powerful personal brand that combines lifestyle content, entrepreneurship insights, and cultural representation. Noor's journey from content creation to business ownership serves as an inspiration for aspiring creators and entrepreneurs in the digital age.`,
    website: "https://www.instagram.com/noorstars",
    revealDate: new Date('2025-09-01T00:00:00'),
    talk: {
      title: "When Life Stops You: Finding Your Why Again",
      description: "When Noor Naem, known as Noor Stars, learned her mother had cancer, everything in her life split into two worlds: the strong public image and the private fear of losing the person she loves most. She shares the four stages she moved through, what pain revealed about the people around her, and where she borrowed strength until she could stand again. This talk is a reminder to reconnect with your “why”, the fuel that can carry you through the hardest moments.",
      language: "Arabic",
      topic: "Life",
      tags: ["Achievement", "Family", "Health", "Life", "Money", "Personal growth"],
    },
  }
];

export const carouselSpeakers = [...mainSpeakers];

export const gridSpeakers = [...mainSpeakers];

// Global Idea Search images
import ahmadAburobImage from '../../assets/ahmadaburob.jpg?optimized';
import reemaDarrasImage from '../../assets/Global speakers pics/Reema.jpg?optimized';
import salahHamedImage from '../../assets/Global speakers pics/Salah Hamed.jpg?optimized';
import dinaHalasehImage from '../../assets/Dina Hulseh.jpg?optimized';
import nellyAttarImage from '../../assets/Global speakers pics/Nelly.jpg?optimized';
import parisNorrissImage from '../../assets/Global speakers pics/paris.jpg?optimized';
import talaAlKurdImage from '../../assets/Global speakers pics/Tala AlKurd.jpg?optimized';
import ibrahimAburajabImage from '../../assets/ibrahim.jpg?optimized';

export interface GlobalIdeaSearchSpeaker {
  id: number;
  name: string;
  badge: string;
  title: string;
  image: string;
  videoUrl?: string;
  description: string;
  website?: string;
  showWebsiteInArchive?: boolean;
  talk: TalkInfo;
}

export const globalIdeaSearchSpeakers: GlobalIdeaSearchSpeaker[] = [
  {
    id: 108,
    name: "Ahmad Aburob",
    badge: "Content Creator",
    title: "CEO at The Content Factory | YouTuber with 10M subscribers",
    image: ahmadAburobImage,
    videoUrl: "https://youtu.be/pfM-Z64F5SE?si=t47b5Q1w4efza3Z1",
    description: "Ahmad Aburob is a Jordanian YouTuber, entrepreneur, and CEO of The Content Factory (TCF). With over 9 million subscribers, he has built one of the Arab world's largest infotainment channels, mixing humor, storytelling, and science into cinematic content.",
    website: "https://www.instagram.com/aburob/",
    talk: {
      title: "How I Learned to Defeat My Ego",
      description: "When his life hit a low point, YouTuber and entrepreneur Ahmad Aburob realized his biggest battle was not the situation around him, but the ego inside him. He shares the mindset shifts that helped him let go of pride, regain control, and rebuild with clarity and resilience.",
      language: "Arabic",
      topic: "Business",
      tags: ["Business", "Control", "Hardship", "Life"],
    },
  },
  {
    id: 102,
    name: "Reema Darras",
    badge: "Leadership Expert",
    title: "Emotional Intelligence & Leadership Expert",
    image: reemaDarrasImage,
    videoUrl: "https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum",
    description: "Reema Darras is an Emotional Intelligence enthusiast and keynote speaker and leadership development expert who inspires people to lead boldly by creating environments where they feel seen, heard, and empowered.",
    website: "https://reemadarras.com",
    talk: {
      title: "Redefining Resilience Beyond the Boardroom",
      description: "What if the strongest people are not the ones celebrated at the top, but those carrying burdens most of us never see? Emotional intelligence and leadership expert Reema Darras challenges the way we define resilience and success, and shows why real strength is often collective, rooted in compassion, community, and truth.",
      language: "English",
      topic: "Global Issues",
      tags: ["Climate Change", "Conflict", "Empathy", "Leadership", "Mental health", "Social Justice"],
    },
  },
  {
    id: 107,
    name: "Salah Hamed",
    badge: "Tech Content Creator",
    title: "CEO of Basha Media Productions",
    image: salahHamedImage,
    videoUrl: "https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m",
    description: "Salah is a Jordanian tech enthusiast who spent 7 years of his professional career restructuring marketing strategies for brands all over the middle east. In 2014, Salah decided to pursue his real passion in creating quality Arabic content.",
    website: "https://www.youtube.com/AndroidBasha",
    talk: {
      title: "How a 10-Second Ringtone Changed My Life",
      description: "A 10-second ringtone sparked a curiosity that set Salah Hamed on a completely new path, from marketing to building Arabic tech content full time. He shares how one small moment can start a bigger mission, and why creating accessible tech stories in Arabic can inspire more people to learn, explore, and build.",
      language: "English",
      topic: "Technology",
      tags: ["Positive Thinking", "Productivity", "Social Entrepreneurship", "Technology"],
    },
  },
  {
    id: 109,
    name: "Dina Halaseh",
    badge: "Brain Trainer",
    title: "Educational Psychologist & Brain Trainer",
    image: dinaHalasehImage,
    videoUrl: "https://youtu.be/GfzHjubCN7s?si=ADy6J7cvRhJVu-n-",
    description: "Dina Halaseh is an educational psychologist and certified brain trainer who has spent more than a decade helping children and adults unlock their learning potential.",
    website: "https://www.linkedin.com/in/dina-halaseh-26302a4a/",
    talk: {
      title: "Train Your Brain To Get Smarter",
      description: "Many people assume intelligence is something you are born with, but educational psychologist and brain trainer Dina Halaseh argues it can be strengthened. Drawing on real stories from her work with students and adults, she explains how building core skills like attention, memory, and reasoning can improve learning, confidence, and everyday performance.",
      language: "English",
      topic: "Education",
      tags: ["Brain", "Cognitive science", "Decision making", "Development", "Education", "Memory"],
    },
  },
  {
    id: 101,
    name: "Nelly Attar",
    badge: "Athlete",
    title: "Extreme Sports Athlete",
    image: nellyAttarImage,
    videoUrl: "https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ",
    description: "Nelly Attar is a Lebanese-Saudi mountaineer, sports entrepreneur, and former psychologist who has become one of the Arab world's leading voices in sports and women's empowerment.",
    website: "https://www.linkedin.com/in/nellyattar",
    talk: {
      title: "How Far Are You Willing to Go?",
      description: "Before women could train publicly in Saudi Arabia, athlete and adventurer Nelly Attar taught dance classes and helped build an underground sports community. She shares how taking that risk led to the Kingdom's first dance studio and later pushed her toward Everest and K2, and what courage can look like when it is shaped by loss and the choice to keep going.",
      language: "English",
      topic: "Life",
      tags: ["Achievement", "Adventure", "Creativity", "Extreme Sports", "Grit", "Women"],
    },
  },
  {
    id: 103,
    name: "Paris Norriss",
    badge: "TV Host",
    title: "Keynote speaker, adventurer and TV presenter",
    image: parisNorrissImage,
    videoUrl: "https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI",
    description: "Paris Norriss is a keynote speaker, adventurer and TV presenter. At the TED Global Idea Search at TEDxAmman 2025, he drew on his 39-day row across the Pacific Ocean to share The Grit Code, his approach to staying steady under pressure and recovering from setbacks.",
    website: "https://www.parisnorriss.com/keynote-speaker-jordan.html",
    showWebsiteInArchive: true,
    talk: {
      title: "The Grit Code",
      description: "Adventurer and TV host Paris Norriss recounts his 39-day row across the Pacific Ocean and the moment a cargo ship nearly ended everything. From that experience, he shares the \"Grit Code\" as a practical mindset framework to stay steady under pressure, recover fast from setbacks, and keep moving toward meaningful goals.",
      language: "English",
      topic: "Social Sciences",
      tags: ["Adventure", "Grit", "Leadership", "Positive Thinking", "Psychology", "Vision"],
    },
  },
  {
    id: 106,
    name: "Tala Al Kurd",
    badge: "Mental Health Advocate",
    title: "Psychotherapist, Mental Health advocate",
    image: talaAlKurdImage,
    videoUrl: "https://www.youtube.com/watch?v=H0VRzyFQgY8",
    description: "Tala Al Kurd holds an MA in Psychotherapy and Counselling and a Postgraduate Diploma in Education. She has over 20 years of experience in the mental health field.",
    website: "https://www.linkedin.com/in/tala-al-kurd-68362437",
    talk: {
      title: "Reclaiming Our Mental Health Roots",
      description: "Many people think of mental health only as a diagnosis, but psychotherapist and mental health advocate Tala Al Kurd invites a different view: well-being as a daily way of life. She shows how care and resilience have long been woven into culture through language, music, art, and faith, and how recognizing those roots can help reduce stigma and support a more balanced, human approach to mental health.",
      language: "English",
      topic: "Health",
      tags: ["Choice", "Communication", "Health", "Ideas", "Language", "Mental health"],
    },
  },
  {
    id: 105,
    name: "Ibrahim Aburajab",
    badge: "Tech Builder",
    title: "Entrepreneur | Technology Builder",
    image: ibrahimAburajabImage,
    videoUrl: "https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp",
    description: "Ibrahim Aburajab is a dynamic technology leader and entrepreneur who has co-founded and scaled multiple startups across the MENA region, delivering high-impact platforms in cloud, AI/ML, and digital transformation.",
    website: "https://www.linkedin.com/in/ibrahimaburajab/",
    talk: {
      title: "Impact Through Technology",
      description: "After traveling across Jordan, Ibrahim Aburajab saw how many local guides, artisans, cooks, and beekeepers have powerful stories and skills that rarely reach beyond their communities. He shares how human-centered digital platforms can help those voices be heard, connect hidden talent with global audiences, and create real economic and cultural impact.",
      language: "English",
      topic: "Technology",
      tags: ["Community", "Developing World", "Global issues", "Impact", "Technology", "Women in business"],
    },
  },
];
