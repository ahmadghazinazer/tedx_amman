import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { m as motion, AnimatePresence } from 'framer-motion';
import { FiMenu, FiX, FiChevronDown } from 'react-icons/fi';
import { useSiteSettings } from '../context/SiteSettingsContext';

// ── Dropdown panel shared styles ────────────────────────────────────────────
const DROPDOWN_BASE =
  'absolute top-full mt-2 bg-white/95 backdrop-blur-md border border-gray-100 rounded-2xl shadow-xl overflow-hidden py-1.5 min-w-[160px] z-50';

const Navbar = () => {
  const { settings } = useSiteSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [programOpen, setProgramOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const location = useLocation();
  const programRef = useRef<HTMLDivElement>(null);
  const aboutRef = useRef<HTMLDivElement>(null);
  const archiveRef = useRef<HTMLDivElement>(null);

  // ── Scroll listener ──────────────────────────────────────────────────────
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ── Close everything on route change ────────────────────────────────────
  useEffect(() => {
    setIsOpen(false);
    setProgramOpen(false);
    setAboutOpen(false);
    setArchiveOpen(false);
  }, [location]);

  // ── Escape key ───────────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setProgramOpen(false); setAboutOpen(false); setArchiveOpen(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // ── Outside click ────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (programRef.current && !programRef.current.contains(e.target as Node))
        setProgramOpen(false);
      if (aboutRef.current && !aboutRef.current.contains(e.target as Node))
        setAboutOpen(false);
      if (archiveRef.current && !archiveRef.current.contains(e.target as Node))
        setArchiveOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Nav data ─────────────────────────────────────────────────────────────
  const programItems = [
    { name: 'Speakers', path: '/speakers' },
    { name: 'Schedule', path: '/schedule' },
  ];

  const archiveItems = [
    { name: 'Legacy 2025', path: '/legacy' },
    { name: 'Past Talks', path: '/past-talks' },
    { name: 'Media', path: '/media' },
  ];

  const aboutItems = [
    { name: 'About', path: '/about' },
    { name: 'AI Agent', path: '/ai-agent' },
    { name: 'Sponsors', path: '/sponsors' },
    { name: 'Team', path: '/ourteam' },
    { name: 'FAQ', path: '/faq' },
    { name: 'Contact', path: '/contact' },
  ];

  // Conditional tickets based on surprise mode
  const ticketsLabel = settings.dateSurpriseMode ? 'Waitlist & Questions' : 'Tickets';
  const ticketsPath  = settings.dateSurpriseMode ? '/contact'             : '/tickets';

  const allMobileItems = [
    { name: 'Home',        path: '/' },
    ...programItems,
    { name: ticketsLabel,  path: ticketsPath },
    { name: 'Venue',       path: '/location' },
    { name: 'Media',       path: '/media' },
    { name: 'Past Talks',  path: '/past-talks' },
    { name: 'Legacy 2025', path: '/legacy' },
    ...aboutItems,
  ];

  // ── Active helpers ───────────────────────────────────────────────────────
  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const isProgramActive = programItems.some(i => isActive(i.path));
  const isAboutActive   = aboutItems.some(i => isActive(i.path));
  const isArchiveActive = archiveItems.some(i => isActive(i.path));

  const transparent = !scrolled;

  // ── Style builders ───────────────────────────────────────────────────────
  const linkCls = (active: boolean) =>
    `relative font-medium text-sm transition-colors duration-300 whitespace-nowrap ${
      active
        ? transparent ? 'text-white'        : 'text-ted-red'
        : transparent ? 'text-white/70 hover:text-white' : 'text-gray-700 hover:text-ted-red'
    }`;

  const triggerCls = (active: boolean) =>
    `flex items-center gap-1 font-medium text-sm transition-colors duration-300 whitespace-nowrap ${
      active
        ? transparent ? 'text-white'        : 'text-ted-red'
        : transparent ? 'text-white/70 hover:text-white' : 'text-gray-700 hover:text-ted-red'
    }`;

  const dropdownItemCls = (active: boolean) =>
    `block px-5 py-2.5 text-sm font-medium transition-colors duration-200 ${
      active
        ? 'text-ted-red bg-red-50/70'
        : 'text-gray-700 hover:text-ted-red hover:bg-gray-50'
    }`;

  const dropdownMotion = {
    initial:    { opacity: 0, y: 8,  scale: 0.97 },
    animate:    { opacity: 1, y: 0,  scale: 1    },
    exit:       { opacity: 0, y: 8,  scale: 0.97 },
    transition: { duration: 0.18, ease: 'easeOut' },
  };

  const chevron = (open: boolean) => (
    <motion.span
      animate={{ rotate: open ? 180 : 0 }}
      transition={{ duration: 0.2 }}
      className="inline-flex"
    >
      <FiChevronDown size={13} />
    </motion.span>
  );

  return (
    <nav
      className={`fixed w-full z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md shadow-[0_1px_20px_rgba(0,0,0,0.08)]'
          : 'bg-transparent'
      }`}
    >
      <div className="container-padding">
        <div className="flex items-center justify-between h-16">

          {/* ── Logo ── */}
          <Link to="/" className="flex items-center flex-shrink-0">
            <span className="text-2xl font-bold text-ted-red">TEDx</span>
            <span
              className={`text-2xl font-bold transition-colors duration-500 ${
                transparent ? 'text-white' : 'text-gray-900'
              }`}
            >
              Amman
            </span>
          </Link>

          {/* ── Desktop Navigation ── */}
          <div className="hidden md:flex items-center gap-4 lg:gap-5 xl:gap-6">

            {/* Home */}
            <Link to="/" className={linkCls(isActive('/'))}>
              Home
              {isActive('/') && (
                <motion.div
                  layoutId="nav-underline"
                  className={`absolute -bottom-1 left-0 right-0 h-[2px] rounded-full ${transparent ? 'bg-white' : 'bg-ted-red'}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                />
              )}
            </Link>

            {/* Program ▾ */}
            <div ref={programRef} className="relative">
              <button
                id="nav-program-btn"
                onClick={() => { setProgramOpen(p => !p); setAboutOpen(false); }}
                aria-expanded={programOpen}
                aria-haspopup="listbox"
                className={triggerCls(isProgramActive)}
              >
                Program {chevron(programOpen)}
              </button>

              <AnimatePresence>
                {programOpen && (
                  <motion.div {...dropdownMotion} className={`${DROPDOWN_BASE} left-0`} role="listbox">
                    {programItems.map(item => (
                      <Link
                        key={item.name}
                        to={item.path}
                        onClick={() => setProgramOpen(false)}
                        className={dropdownItemCls(isActive(item.path))}
                      >
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Tickets / Join Waitlist */}
            <Link to={ticketsPath} className={linkCls(isActive(ticketsPath))}>
              {ticketsLabel}
              {isActive(ticketsPath) && (
                <motion.div
                  layoutId="nav-underline"
                  className={`absolute -bottom-1 left-0 right-0 h-[2px] rounded-full ${transparent ? 'bg-white' : 'bg-ted-red'}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                />
              )}
            </Link>

            {/* Venue */}
            <Link to="/location" className={linkCls(isActive('/location'))}>
              Venue
              {isActive('/location') && (
                <motion.div
                  layoutId="nav-underline"
                  className={`absolute -bottom-1 left-0 right-0 h-[2px] rounded-full ${transparent ? 'bg-white' : 'bg-ted-red'}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                />
              )}
            </Link>

            {/* Media */}
            <Link to="/media" className={linkCls(isActive('/media'))}>
              Media
              {isActive('/media') && (
                <motion.div
                  layoutId="nav-underline"
                  className={`absolute -bottom-1 left-0 right-0 h-[2px] rounded-full ${transparent ? 'bg-white' : 'bg-ted-red'}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                />
              )}
            </Link>

            {/* 2025 Archive ▾ */}
            <div ref={archiveRef} className="relative">
              <button
                id="nav-archive-btn"
                onClick={() => { setArchiveOpen(p => !p); setProgramOpen(false); setAboutOpen(false); }}
                aria-expanded={archiveOpen}
                aria-haspopup="listbox"
                className={triggerCls(isArchiveActive)}
              >
                2025 Archive {chevron(archiveOpen)}
              </button>

              <AnimatePresence>
                {archiveOpen && (
                  <motion.div {...dropdownMotion} className={`${DROPDOWN_BASE} left-0`} role="listbox">
                    {archiveItems.map(item => (
                      <Link
                        key={item.name}
                        to={item.path}
                        onClick={() => setArchiveOpen(false)}
                        className={dropdownItemCls(isActive(item.path))}
                      >
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* About ▾ */}
            <div ref={aboutRef} className="relative">
              <button
                id="nav-about-btn"
                onClick={() => { setAboutOpen(p => !p); setProgramOpen(false); }}
                aria-expanded={aboutOpen}
                aria-haspopup="listbox"
                className={triggerCls(isAboutActive)}
              >
                About {chevron(aboutOpen)}
              </button>

              <AnimatePresence>
                {aboutOpen && (
                  <motion.div {...dropdownMotion} className={`${DROPDOWN_BASE} right-0`} role="listbox">
                    {aboutItems.map(item => (
                      <Link
                        key={item.name}
                        to={item.path}
                        onClick={() => setAboutOpen(false)}
                        className={dropdownItemCls(isActive(item.path))}
                      >
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* AI Agent Button */}
            <Link
              to="/ai-agent"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${
                isActive('/ai-agent')
                  ? 'bg-ted-red text-white shadow-md shadow-red-500/30'
                  : transparent
                    ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                    : 'bg-ted-red/10 hover:bg-ted-red/20 text-ted-red border border-ted-red/30'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              AI Agent
            </Link>

            {/* Nominate CTA */}
            <motion.div
              whileHover={{ scale: 1.06, boxShadow: '0 0 22px rgba(230,43,30,0.5)' }}
              whileTap={{ scale: 0.96 }}
              className="ml-1 rounded-full"
              style={{ boxShadow: '0 0 0px rgba(230,43,30,0)' }}
            >
              <Link
                to="/nominate"
                id="navbar-nominate-cta"
                className="block px-5 py-2 rounded-full font-bold text-sm text-white bg-ted-red hover:bg-red-700 transition-colors duration-300"
              >
                Nominate
              </Link>
            </motion.div>
          </div>

          {/* ── Mobile hamburger ── */}
          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className={`p-2.5 rounded-md transition-colors duration-300 ${
                transparent
                  ? 'text-white hover:bg-white/10'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              aria-label="Toggle menu"
              aria-expanded={isOpen}
              aria-controls="mobile-navigation"
            >
              {isOpen ? <FiX size={24} /> : <FiMenu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {settings.announcementEnabled && settings.announcementText && (
        <div className="pointer-events-none absolute left-0 right-0 top-full flex justify-center px-4 pt-3">
          {settings.announcementUrl ? (
            <a
              href={settings.announcementUrl}
              className="pointer-events-auto max-w-[min(92vw,720px)] rounded-full border border-ted-red/35 bg-black/90 px-5 py-2 text-center text-xs font-bold tracking-wide text-white shadow-[0_12px_40px_rgba(0,0,0,0.32)] backdrop-blur-xl transition-colors hover:border-ted-red"
            >
              <span className="mr-2 text-ted-red">TEDxAmman</span>{settings.announcementText}
            </a>
          ) : (
            <div className="max-w-[min(92vw,720px)] rounded-full border border-ted-red/35 bg-black/90 px-5 py-2 text-center text-xs font-bold tracking-wide text-white shadow-[0_12px_40px_rgba(0,0,0,0.32)] backdrop-blur-xl">
              <span className="mr-2 text-ted-red">TEDxAmman</span>{settings.announcementText}
            </div>
          )}
        </div>
      )}

      {/* ── Mobile Drawer ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            id="mobile-navigation"
            className="md:hidden absolute left-0 right-0 max-h-[calc(100dvh-64px)] overscroll-contain overflow-y-auto bg-white/95 backdrop-blur-md shadow-lg border-t border-gray-100 safe-bottom"
          >
            <div className="container-padding py-4 space-y-1">
              {allMobileItems.map(item => (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`block py-3 px-3 rounded-lg text-sm font-medium transition-colors duration-200 ${
                    isActive(item.path)
                      ? 'text-ted-red bg-red-50 border-l-2 border-ted-red pl-4'
                      : 'text-gray-700 hover:text-ted-red hover:bg-gray-50'
                  }`}
                  onClick={() => setIsOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
              <div className="pt-2">
                <Link
                  to="/nominate"
                  className="block py-3 px-4 rounded-full text-center bg-ted-red text-white font-bold text-sm hover:bg-red-700 transition-colors duration-300"
                  onClick={() => setIsOpen(false)}
                >
                  Nominate
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
