import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiAward, FiGlobe } from 'react-icons/fi';
import theatreImage from '../../assets/moments/2025/theatre-night.webp';
import './MilestonesSection.css';

// Historical 2025 figures, independent of the upcoming edition's settings.
const achievements = [
  { value: '4,000', suffix: '+', label: 'People brought together' },
  { value: '6', label: 'TEDxAmman main-stage speakers' },
  { value: '8', label: 'Regional Global Idea Search speakers' },
  { value: '9', label: 'Global Idea Search host cities worldwide' },
];

const milestones = [
  {
    number: '01',
    eyebrow: 'International collaboration',
    icon: FiGlobe,
    title: 'TED Global Idea Search',
    description: 'Amman joined nine host cities across six continents. After sharing her story here, Nelly Attar went on to speak at TED2026 in Vancouver.',
    href: '/legacy#global-idea-search',
    link: 'Follow the journey',
  },
  {
    number: '02',
    eyebrow: 'Royal recognition',
    icon: FiAward,
    title: 'Royal Patronage',
    description: 'Held under the Royal Patronage of HRH Princess Sumaya bint El Hassan, whose recorded address celebrated science, dialogue and creativity.',
    href: '/legacy#story',
    link: 'Discover the story',
  },
];

export default function MilestonesSection() {
  const reducedMotion = useReducedMotion();
  const reveal = (delay = 0) => ({
    initial: reducedMotion ? false as const : { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : delay },
  });

  return (
    <section id="achievements" className="home-achievements" aria-labelledby="home-achievements-title">
      <div className="home-achievements__shell">
        <motion.div {...reveal()} className="home-achievements__heading">
          <div>
            <p className="home-achievements__eyebrow">TEDxAmman 2025 <span aria-hidden="true">/</span> Milestones</p>
            <h2 id="home-achievements-title">Key <span>Achievements.</span></h2>
          </div>
          <div className="home-achievements__intro">
            <p>A gathering rooted in Amman.<br />Ideas that reached a global stage.</p>
            <Link className="home-achievements__link" to="/legacy">Explore the 2025 edition <FiArrowUpRight aria-hidden="true" /></Link>
          </div>
        </motion.div>

        <motion.dl {...reveal(0.08)} className="home-achievements__figures" aria-label="TEDxAmman 2025 in numbers">
          {achievements.map(item => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}{item.suffix && <span>{item.suffix}</span>}</dd>
            </div>
          ))}
        </motion.dl>

        <div className="home-achievements__stories">
          {milestones.map((milestone, index) => {
            const Icon = milestone.icon;
            return (
              <motion.article {...reveal(0.12 + index * 0.08)} key={milestone.number} className="home-achievements__story">
                <div className="home-achievements__story-top"><span>{milestone.number}</span><Icon aria-hidden="true" /></div>
                <p className="home-achievements__category">{milestone.eyebrow}</p>
                <h3>{milestone.title}</h3>
                <p className="home-achievements__description">{milestone.description}</p>
                <Link className="home-achievements__link" to={milestone.href}>{milestone.link}<FiArrowUpRight aria-hidden="true" /></Link>
              </motion.article>
            );
          })}
          <motion.article {...reveal(0.28)} className="home-achievements__setting">
            <img src={theatreImage} alt="TEDxAmman 2025 stage and audience illuminating the Roman Theatre at night" loading="lazy" decoding="async" width="1600" height="1067" />
            <div className="home-achievements__setting-content">
              <p className="home-achievements__category">03 <span aria-hidden="true">/</span> Where ideas met history</p>
              <h3>A historic setting.<br />A shared experience.</h3>
              <p>The Roman Theatre, Odeon Theatre and Hashemite Square brought talks, music and community into the heart of Amman.</p>
              <Link className="home-achievements__link" to="/legacy#setting">Revisit the setting<FiArrowUpRight aria-hidden="true" /></Link>
            </div>
          </motion.article>
        </div>
        <div className="home-achievements__footnote"><span>The Power of Why?</span><time dateTime="2025-10-04">4 October 2025</time><span>Amman, Jordan</span></div>
      </div>
    </section>
  );
}
