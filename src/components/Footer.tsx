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

  const links = [
    { label: 'Home', to: '/' },
    { label: 'Theme', to: '/theme' },
    { label: 'Speakers', to: '/speakers' },
    { label: 'TEDxAmman 2025', to: '/legacy' },
    { label: 'Schedule', to: '/schedule' },
    { label: ticketLabel, to: ticketPath },
    { label: 'Venue', to: '/location' },
    { label: 'Ask Nashmi', to: '/ai-agent' },
    { label: 'About & Connect', to: '/about' },
    { label: 'Sponsors', to: '/sponsors' },
    { label: 'Team', to: '/ourteam' },
  ];


  return (
    <footer className="relative bg-[#080808] border-t border-white/[0.07] overflow-hidden">

      {/* Subtle top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[1px] bg-gradient-to-r from-transparent via-ted-red/50 to-transparent" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-20 bg-ted-red/[0.04] blur-2xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-16">

          {/* ── Brand ── */}
          <div className="md:col-span-4 flex flex-col gap-5">
            <Link to="/" className="inline-flex items-baseline">
              <span className="text-2xl font-black text-ted-red tracking-tight">TEDx</span>
              <span className="text-2xl font-black text-white tracking-tight">Amman</span>
            </Link>
            <p className="text-gray-500 text-sm leading-relaxed max-w-[280px]">
              An independently organized TEDx event in Amman, sharing ideas from Jordan with the world.
            </p>
            {/* Socials */}
            <div className="flex items-center gap-3 flex-wrap">
              {socials.map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}
                  className="w-11 h-11 -m-1.5 inline-flex items-center justify-center rounded-full text-gray-500 hover:text-ted-red hover:bg-white/5 transition-colors duration-200">
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* ── Nav Links ── */}
          <div className="md:col-span-5">
            <p className="text-[0.6rem] font-black tracking-[0.25em] text-gray-600 uppercase mb-5">Navigate</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
              {links.map(l => (
                <Link key={l.label} to={l.to}
                  className="text-gray-500 hover:text-white text-sm transition-colors duration-200">
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          {/* ── Contact ── */}
          <div className="md:col-span-3 flex flex-col gap-4">
            <p className="text-[0.6rem] font-black tracking-[0.25em] text-gray-600 uppercase">Contact</p>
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

            <Link
              to={ticketPath}
              className="mt-2 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-ted-red text-white text-xs font-black tracking-wider hover:bg-red-600 transition-colors duration-200 shadow-[0_0_16px_rgba(230,43,30,0.25)] w-fit"
            >
              {ticketLabel} →
            </Link>
          </div>

        </div>
      </div>

      {/* ── Bottom Bar ── */}
      <div className="border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[0.7rem] text-gray-600">
          <p className="text-center sm:text-left">This independent TEDx event is operated under license from TED. © {year} TEDxAmman</p>
          <div className="flex items-center gap-4">
            <Link to="/legal" className="hover:text-gray-400 transition-colors">Privacy</Link>
            <Link to="/legal" className="hover:text-gray-400 transition-colors">Terms</Link>
          </div>
        </div>
      </div>

    </footer>
  );
};

export default Footer;
