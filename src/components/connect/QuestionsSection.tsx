import React, { useState } from 'react';
import { FiSearch, FiPlus } from 'react-icons/fi';
import { formatConferenceDate, getConferenceYear, getActivePillars, isPlanned2027Conference, useSiteSettings } from '../../context/SiteSettingsContext';
import { EVENT_2027 } from '../../content/event2027';

interface FAQItem { id: number; question: string; answer: React.ReactNode; category: string; }
const categories = ['All questions', 'The conference', 'Your visit', 'Get involved', 'About TEDx'];
const answerText = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(answerText).join(' ');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return answerText(node.props.children);
  return '';
};
export default function QuestionsSection() {
  const { settings } = useSiteSettings();
  const year = getConferenceYear(settings);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const data: FAQItem[] = [
    {id:1, category:'The conference', question:`What is TEDxAmman ${year} about?`, answer:isPlanned2027Conference(settings) ? <><p><strong>Beyond Why.</strong> {EVENT_2027.introduction}</p><p>The three pillars: {getActivePillars(settings).map(p => p.title).join('; ')}.</p></> : `${settings.themeName}. ${settings.themeDetails}`},
    {id:2, category:'The conference', question:'When and where is the conference?', answer:isPlanned2027Conference(settings) ? 'Planned for 10 July 2027 in Amman, across the Roman Theatre, Hashemite Square and Odeon Theatre. Date and venue arrangements remain subject to confirmation.' : `Conference details: ${formatConferenceDate(settings)}. Venue information will be shared through our official channels.`},
    {id:3, category:'Your visit', question:'How can I get tickets?', answer:<>{settings.statusTicketSales === 'OPEN' ? 'Sales are open.' : settings.statusTicketSales === 'SOLD_OUT' ? 'Tickets are currently sold out.' : 'Tickets are not on general sale yet.'} <a href="/tickets">Check the ticket page</a> or <a href="#waitlist">join our updates list</a>. Subscribing does not reserve a ticket.</>},
    {id:4, category:'The conference', question:'What can I expect on the day?', answer:'Idea-led talks, music, creative experiences and opportunities to connect. The programme, speakers, artists and session times will be announced once confirmed.'},
    {id:5, category:'Get involved', question:'How can I take part?', answer:<>You can <a href="/nominate">nominate a speaker</a>, <a href="/join-team">explore joining the team</a> or <a href="/sponsors">become a partner</a>. Each route has its own selection process.</>},
    {id:6, category:'Your visit', question:'Can you help with accessibility or travel?', answer:<>Tell us about your access requirements using the <a href="#contact">contact form</a>. Seating, access, language support and travel guidance will be published with the confirmed visitor information.</>},
    {id:7, category:'The conference', question:'Will there be an Afters dinner?', answer:'A gala dinner with dining, conversation and live entertainment is proposed for 2027. Its venue, access and ticket inclusion remain to be confirmed.'},
    {id:8, category:'The conference', question:'Where can I watch the talks?', answer:<>Explore <a href="/legacy#talks">TEDxAmman 2025 speakers and videos</a>, including the regional Global Idea Search. Eligible 2027 talks will be submitted through TED’s official publication process.</>},
    {id:9, category:'About TEDx', question:'What is TEDx, and who runs TEDxAmman?', answer:'TEDx events are independently organized under licence from TED. TEDxAmman is led by founders Ahmad Al-Nazer and Tareq Sarayji, alongside a community of organizers, creators and volunteers.'},
    {id:10, category:'About TEDx', question:'What was the TED Global Idea Search?', answer:<>In 2025, Amman hosted eight regional speakers as part of TED’s Global Idea Search. Nelly Attar was selected to speak at TED2026 in Vancouver. <a href="/legacy#global-idea-search">Explore the story</a>.</>},
    {id:11, category:'Get involved', question:'How do I contact the team or stay updated?', answer:<>Use the <a href="#contact">message form</a> or email <a href="mailto:contact@tedxamman.org">contact@tedxamman.org</a>. For conference announcements, <a href="#waitlist">subscribe to updates</a>.</>},
  ];
  const query = search.trim().toLowerCase();
  const filtered = data.filter(item => (category === categories[0] || item.category === category) && (!query || `${item.question} ${answerText(item.answer)}`.toLowerCase().includes(query)));
  const limited = !query && category === categories[0] && !showAll;
  const visible = limited ? filtered.slice(0,5) : filtered;
  return <section id="questions" className="connect-section connect-questions"><div className="connect-shell connect-faq-layout">
    <div className="connect-faq-intro"><p className="connect-eyebrow">The essentials</p><h2>Curious?<br /><span>Start here.</span></h2><p className="connect-prose">A few clear answers to help you plan.</p><a href="#ai-section" className="connect-text-link">Ask Nashmi for more</a></div>
    <div className="connect-faq-content"><label className="connect-search" htmlFor="faq-search"><FiSearch aria-hidden="true" /><span className="sr-only">Search questions and answers</span><input id="faq-search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find an answer…" /></label>
      <div className="connect-filters" aria-label="Question categories">{categories.map(name => <button key={name} type="button" aria-pressed={category === name} onClick={() => {setCategory(name); setOpenId(null);}}>{name}</button>)}</div>
      <p className="connect-result-count" role="status">{limited ? '' : `${filtered.length} ${filtered.length === 1 ? 'answer' : 'answers'}`}</p>
      <div className="connect-accordion">{visible.map(item => <article key={item.id} className={openId === item.id ? 'is-open' : ''}><h3><button type="button" aria-expanded={openId === item.id} aria-controls={`answer-${item.id}`} id={`question-${item.id}`} onClick={() => setOpenId(openId === item.id ? null : item.id)}><span>{item.question}</span><FiPlus aria-hidden="true" /></button></h3><div id={`answer-${item.id}`} aria-labelledby={`question-${item.id}`} hidden={openId !== item.id} className="connect-answer">{item.answer}</div></article>)}</div>
      {!query && category === categories[0] && <button className="connect-faq-more" type="button" aria-expanded={showAll} onClick={() => {setShowAll(!showAll); setOpenId(null);}}>{showAll ? 'Show the essentials' : `Explore all ${data.length} questions`}</button>}
      {filtered.length === 0 && <div className="connect-empty"><h3>No matching questions.</h3><p>Try another word, or ask Nashmi.</p><button type="button" onClick={() => {setSearch(''); setCategory(categories[0]);}}>Reset search</button><a href="#ai-section">Ask Nashmi</a></div>}
    </div></div></section>;
}
