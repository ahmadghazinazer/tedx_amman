import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { m as motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { FiArrowUpRight, FiMenu, FiX } from 'react-icons/fi';
import { useSiteSettings } from '../context/SiteSettingsContext';
import './Navbar.css';

const Navbar = () => {
  const { settings } = useSiteSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const navRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setIsOpen(false); }, [location]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1440px)');
    const closeOnDesktop = () => { if (desktop.matches) setIsOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    mobileRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }
      if (event.key !== 'Tab') return;
      const controls = Array.from(navRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || [])
        .filter(element => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const ticketsLabel = settings.dateSurpriseMode ? 'Waitlist' : 'Tickets';
  const ticketsPath = settings.dateSurpriseMode ? '/about#waitlist' : '/tickets';
  const navItems = [
    { name: 'Home', path: '/', group: 'Conference' },
    { name: ticketsLabel, path: ticketsPath, group: 'Plan your visit' },
    { name: 'Speakers', path: '/speakers', group: 'Conference', compact: true },
    { name: 'Schedule', path: '/schedule', group: 'Plan your visit', compact: true },
    { name: 'Theme', path: '/theme', group: 'Conference' },
    { name: 'Venue', path: '/location', group: 'Plan your visit', compact: true },
    { name: 'Partnerships', path: '/sponsors', group: 'Connect', compact: true },
    { name: 'About & Connect', path: '/about', group: 'Connect' },
    { name: 'Our Team', path: '/ourteam', group: 'Connect' },
    { name: 'TEDxAmman 2025', path: '/legacy', group: 'Conference' },
    { name: 'Media', path: '/media', group: 'Conference' },
    { name: 'Ask Nashmi', path: '/ai-agent', group: 'Connect' },
  ];
  const isActive = (path: string) => {
    const [pathname, hash] = path.split('#');
    if (hash) return location.pathname === pathname && location.hash === `#${hash}`;
    if (pathname === '/about' && settings.dateSurpriseMode && location.hash === '#waitlist') return false;
    return pathname === '/' ? location.pathname === '/' : location.pathname === pathname || location.pathname.startsWith(`${pathname}/`);
  };
  const closeMenu = () => { setIsOpen(false); menuButtonRef.current?.focus(); };

  return <nav ref={navRef} aria-label="Main navigation" className={`site-navbar${scrolled ? ' site-navbar--scrolled' : ''}${isOpen ? ' site-navbar--open' : ''}`}>
    <div className="site-navbar-shell">
      <div className="site-navbar-row">
        <Link to="/" className="site-navbar-brand" aria-label="TEDxAmman home"><span>TEDx</span>Amman</Link>
        <div className="site-navbar-links">
          {navItems.map(item => <Link key={item.path} to={item.path} data-compact={item.compact || undefined} aria-current={isActive(item.path) ? 'page' : undefined} className={`site-navbar-link${isActive(item.path) ? ' is-active' : ''}`}>{item.name}</Link>)}
        </div>
        <div className="site-navbar-actions">
          <Link to={ticketsPath} className="site-navbar-tickets" aria-label={ticketsLabel} aria-current={isActive(ticketsPath) ? 'page' : undefined}>
            {ticketsLabel}<FiArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link to="/nominate" id="navbar-nominate-cta" className="site-navbar-nominate ted-action" aria-current={isActive('/nominate') ? 'page' : undefined}><span className="ted-action-label">Nominate</span></Link>
          <button ref={menuButtonRef} type="button" className="site-navbar-toggle" onClick={() => setIsOpen(previous => !previous)} aria-label={isOpen ? 'Close menu' : 'Open menu'} aria-expanded={isOpen} aria-controls="mobile-navigation">{isOpen ? <FiX aria-hidden="true" size={21} /> : <FiMenu aria-hidden="true" size={21} />}</button>
        </div>
      </div>
    </div>

    {settings.announcementEnabled && settings.announcementText && <div className="site-navbar-announcement">
      {settings.announcementUrl ? <a href={settings.announcementUrl}><span>TEDxAmman</span>{settings.announcementText}</a> : <p><span>TEDxAmman</span>{settings.announcementText}</p>}
    </div>}

    <AnimatePresence>
      {isOpen && <>
        <motion.button type="button" className="site-navbar-backdrop" aria-label="Close navigation overlay" onClick={closeMenu} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .18 }} />
        <motion.div ref={mobileRef} id="mobile-navigation" className="site-navbar-mobile" initial={reduceMotion ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }} transition={{ duration: reduceMotion ? 0 : .2 }}>
          {['Plan your visit', 'Conference', 'Connect'].map(group => <div className="site-navbar-group" key={group}>
            <h2>{group}</h2>
            <div className="site-navbar-mobile-links">{navItems.filter(item => item.group === group).map(item =>
              <Link key={item.path} to={item.path} aria-current={isActive(item.path) ? 'page' : undefined} className={isActive(item.path) ? 'is-active' : ''} onClick={() => setIsOpen(false)}>{item.name}</Link>
            )}</div>
          </div>)}
          <div className="site-navbar-mobile-foot"><Link to="/nominate" onClick={() => setIsOpen(false)}>Nominate a speaker <FiArrowUpRight aria-hidden="true" /></Link></div>
        </motion.div>
      </>}
    </AnimatePresence>
  </nav>;
};

export default Navbar;
