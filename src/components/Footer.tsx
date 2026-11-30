import { Link } from 'react-router-dom';
import { FiInstagram, FiFacebook, FiYoutube, FiLinkedin, FiMail } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { useSiteSettings } from '../context/SiteSettingsContext';

const XLogo = () => (
  <svg viewBox="0 0 24 24" className="w-[1.1rem] h-[1.1rem]" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);



const Footer = () => {
  const { settings } = useSiteSettings();
  const year = new Date().getFullYear();

  const socials = [
    ...(settings.socialFacebook ? [{ icon: <FiFacebook className="w-[1.1rem] h-[1.1rem]" />, href: settings.socialFacebook, label: 'Facebook' }] : []),
    ...(settings.socialInstagram ? [{ icon: <FiInstagram className="w-[1.1rem] h-[1.1rem]" />, href: settings.socialInstagram, label: 'Instagram' }] : []),
    ...(settings.socialYoutube ? [{ icon: <FiYoutube className="w-[1.1rem] h-[1.1rem]" />, href: settings.socialYoutube, label: 'YouTube' }] : []),
    ...(settings.socialLinkedin ? [{ icon: <FiLinkedin className="w-[1.1rem] h-[1.1rem]" />, href: settings.socialLinkedin, label: 'LinkedIn' }] : []),
    ...(settings.socialX ? [{ icon: <XLogo />, href: settings.socialX, label: 'X' }] : []),
    ...(settings.socialWhatsapp ? [{ icon: <FaWhatsapp className="w-[1.1rem] h-[1.1rem]" />, href: settings.socialWhatsapp, label: 'WhatsApp' }] : []),
  ];

  const ticketLabel = settings.dateSurpriseMode ? 'Waitlist & Questions' : 'Tickets';
  const ticketPath = settings.dateSurpriseMode ? '/about#waitlist' : '/tickets';

  const linkGroups = [
    { title: 'Conference', links: [
      { label: 'Home', to: '/' },
      { label: 'Theme', to: '/theme' },
      { label: 'Speakers', to: '/speakers' },
      { label: 'Schedule', to: '/schedule' },
      { label: 'Venue', to: '/location' },
      { label: ticketLabel, to: ticketPath },
    ] },
    { title: 'Explore', links: [
      { label: 'Partnerships', to: '/sponsors' },
      { label: 'Our Team', to: '/ourteam' },
      { label: 'TEDxAmman 2025', to: '/legacy' },
      { label: 'Media', to: '/media' },
      { label: 'About & Connect', to: '/about' },
      { label: 'Ask Nashmi', to: '/ai-agent' },
    ] },
  ];


  return (
    <footer className="relative bg-[#080808] border-t border-white/[0.07] overflow-hidden">

      {/* Subtle top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[1px] bg-gradient-to-r from-transparent via-ted-red/50 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-20 bg-ted-red/[0.04] blur-2xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-12 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] md:gap-7 lg:gap-16">

          {/* ── Brand ── */}
          <div className="flex flex-col gap-5">
            <Link to="/" className="inline-flex items-baseline">
              <span className="text-2xl font-black text-ted-red tracking-tight">TEDx</span>
              <span className="text-2xl font-black text-white tracking-tight">Amman</span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed max-w-[280px]">
              An independently organized TEDx event in Amman, sharing ideas from Jordan with the world.
            </p>
            {/* Socials */}
            <div className="flex items-center gap-1 flex-wrap">
              {socials.map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}
                  className="w-11 h-11 inline-flex items-center justify-center rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-colors duration-200">
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* ── Nav Links ── */}
          <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-4">
            {linkGroups.map(group => <div key={group.title}>
              <h2 className="text-sm font-semibold text-white mb-3">{group.title}</h2>
              <ul className="space-y-1">{group.links.map(link =>
                <li key={link.to}><Link to={link.to} className="inline-flex items-center min-h-8 text-gray-400 hover:text-white hover:underline underline-offset-4 text-sm">{link.label}</Link></li>
              )}</ul>
            </div>)}
          </nav>

          {/* ── Contact ── */}
          <div className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-white">Contact</h2>
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`}
                className="flex min-w-0 items-center gap-2.5 text-gray-300 hover:text-white text-sm transition-colors duration-200 group">
                <FiMail aria-hidden="true" className="w-4 h-4 flex-shrink-0 group-hover:text-ted-red transition-colors" />
                <span className="break-all">{settings.contactEmail}</span>
              </a>
            )}
            {settings.socialWhatsapp && (
              <a href={settings.socialWhatsapp} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-gray-300 hover:text-white text-sm transition-colors duration-200 group">
                <FaWhatsapp className="w-4 h-4 flex-shrink-0 group-hover:text-ted-red transition-colors" />
                WhatsApp Us
              </a>
            )}

          </div>

        </div>
      </div>

      {/* ── Bottom Bar ── */}
      <div className="border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <p className="text-center sm:text-left">This independent TEDx event is operated under license from TED. © {year} TEDxAmman</p>
          <div className="flex items-center gap-4">
            <Link to="/legal#privacy" className="inline-flex items-center min-h-8 hover:text-white">Privacy</Link>
            <Link to="/legal#terms" className="inline-flex items-center min-h-8 hover:text-white">Terms</Link>
          </div>
        </div>
      </div>

    </footer>
  );
};

export default Footer;
