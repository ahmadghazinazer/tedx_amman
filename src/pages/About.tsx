import { lazy, Suspense } from 'react';
import { m as motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { useSiteSettings, getConferenceYear } from '../context/SiteSettingsContext';
import QuestionsSection from '../components/connect/QuestionsSection';
import ContactSection from '../components/connect/ContactSection';
import { EVENT_2027 } from '../content/event2027';
import storyPhoto from '../assets/stage_speaker.jpg?optimized';
const AIAgent = lazy(() => import('./AIAgent'));
import './About.css';

export default function About() {
  const { settings } = useSiteSettings();
  const reducedMotion = useReducedMotion();
  return <>
    <SEO title="About & Connect | TEDxAmman" description="Discover the story behind TEDxAmman, explore answers about Beyond Why, and connect with our team. All your questions, in one place." path="/about" />
    <main className="connect-page">
      <section className="connect-hero">
        <div className="connect-hero-backdrop" aria-hidden="true"><div className="connect-hero-glow connect-hero-glow--left" /><div className="connect-hero-glow connect-hero-glow--right" /><div className="connect-hero-horizon" /></div>
        <motion.div className="connect-shell connect-hero-content" initial={reducedMotion ? false : {opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.7}}>
          <p className="connect-eyebrow">Where ideas meet history</p>
          <div className="connect-hero-brand"><span>TEDx</span>Amman</div>
          <h1>About &amp; <span>Connect</span></h1>
          <p className="connect-hero-intro">Get to know the story. Find your answers.<br />Start a conversation with our team.</p>
          <nav aria-label="Explore About & Connect" className="connect-hero-nav"><a href="#story" className="ted-action"><span className="ted-action-label">Our story</span></a><a href="#questions" className="ted-action"><span className="ted-action-label">Your questions</span></a><a href="#ai-section" className="ted-action"><span className="ted-action-label">Ask Nashmi</span></a><a href="#contact" className="ted-action"><span className="ted-action-label">Get in touch</span></a><a href="#waitlist" className="ted-action"><span className="ted-action-label">Stay updated</span></a></nav>
        </motion.div>
      </section>
      <section id="story" className="connect-section connect-story"><div className="connect-shell"><div className="connect-story-layout"><div><p className="connect-eyebrow">A city. A community. A shared curiosity.</p><h2>Ideas with roots.<br /><span>Possibilities without limits.</span></h2><p className="connect-prose">TEDxAmman is an independently organized TEDx event bringing people together around original ideas, meaningful stories and new perspectives. Jordanian and regional voices meet a wider world, in the heart of Amman.</p><p className="connect-prose">In 2025, The Power of Why brought more than 4,000 people together at the Roman Theatre, alongside a regional TED Global Idea Search. That spirit of curiosity continues into our next chapter.</p><Link to="/legacy" className="connect-text-link">Explore TEDxAmman 2025</Link></div><figure className="connect-story-photo"><img src={storyPhoto} alt="A speaker presenting on the TEDxAmman 2025 stage at the Roman Theatre" loading="lazy" /><figcaption>Ideas on the red circle / TEDxAmman 2025</figcaption></figure></div>
        <div className="connect-theme"><div><p className="connect-eyebrow">TEDxAmman {getConferenceYear(settings)}</p><h3>Beyond <span>Why.</span></h3></div><div><p className="connect-theme-lead">{EVENT_2027.introduction}</p><p className="connect-prose">{EVENT_2027.description}</p><Link to="/theme" className="connect-text-link">Get to know the theme</Link></div></div>
        <div className="connect-about-grid"><article><span className="connect-index">01 / The idea</span><h3>What is TEDx?</h3><p>TEDx brings people together to share a TED-like experience through locally organized events. The “x” means independently organized: TED provides general guidance, while each TEDx event is shaped and run by its own team under licence.</p><a href="https://www.ted.com/about/programs-initiatives/tedx-program" target="_blank" rel="noopener noreferrer" className="connect-text-link">Discover the TEDx programme</a></article><article><span className="connect-index">02 / The inspiration</span><h3>About TED</h3><p>TED is a nonprofit devoted to discovering and sharing ideas that spark conversation, deepen understanding and drive meaningful change. It brings perspectives from science, technology, culture and the human experience to a worldwide audience.</p><a href="https://www.ted.com/about/our-organization" target="_blank" rel="noopener noreferrer" className="connect-text-link">Explore TED</a></article><article><span className="connect-index">03 / The people</span><h3>Made by a community</h3><p>Led by founders Ahmad Al-Nazer and Tareq Sarayji, TEDxAmman is built by a team of organizers, creators and volunteers. Their shared purpose: a thoughtful experience where ideas and people can connect.</p><Link to="/ourteam" className="connect-text-link">Meet our team</Link></article></div>
      </div></section>
      <QuestionsSection />
      <section className="connect-pathways"><div className="connect-shell"><p className="connect-eyebrow">Be part of the conversation</p><div className="connect-pathway-grid">{[{number:'01',name:'Share an idea',description:'Nominate a voice or an idea worth hearing.',to:'/nominate'},{number:'02',name:'Build with us',description:'Explore opportunities to join the organizing team.',to:'/join-team'},{number:'03',name:'Become a partner',description:'Bring your organization into the conversation.',to:'/sponsors'}].map(item => <Link key={item.to} to={item.to}><span>{item.number}</span><h3>{item.name}</h3><p>{item.description}</p></Link>)}</div></div></section>
      <section id="ai-section" className="connect-section connect-agent"><div className="connect-shell connect-agent-layout"><div className="connect-agent-intro"><p className="connect-eyebrow">Your TEDxAmman companion</p><h2>A little curiosity.<br /><span>A conversation away.</span></h2><p className="connect-prose">Meet Nashmi. Ask about Beyond Why, planning your visit or getting involved — right here.</p><a href="#contact" className="connect-text-link">Prefer to ask our team?</a><p className="connect-agent-note">AI answers can make mistakes. Our team can confirm the details.</p></div><Suspense fallback={<div className="connect-agent-loading" role="status">Getting Nashmi ready…</div>}><AIAgent embedded /></Suspense></div></section>
      <ContactSection />
    </main>
  </>;
}
