import { adminFetch } from '../../utils/admin-fetch';
import { ADMIN_PAGE_LABELS, canAccessAdminRoute, adminLandingPage } from '../../utils/admin-permissions';
import { ADMIN_WORKSPACE_GROUPS } from '../../utils/admin-workspaces';
import React, { useState, useEffect, useRef } from 'react';
import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { ToastProvider } from '../../components/Toast';
import {
  LayoutDashboard,
  Users,
  Ticket,
  Tags,
  LogOut,
  QrCode,
  CreditCard,
  History,
  Mail,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Clock,
  FileText,
  MailCheck,
  Package,
  Building2,
  Settings2,
  PanelTop,
  KeyRound,
  UserCog,
  ServerCog,
  Contact,
  Mic,
  CalendarClock,
  MessageSquare,
  Newspaper,
  Briefcase,
  Webhook,
  Search,
  Presentation,
} from 'lucide-react';
import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

import MandatoryTotpSetupGate from '../../components/admin/MandatoryTotpSetupGate';
import OmniSearch from '../../components/admin/OmniSearch';
import '../../components/admin/OperationsUI.css';

export default function AdminLayout() {
  const { isAuthenticated, user, logout, token, updateUser } = useAdminAuth();
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const reducedMotion = useReducedMotion();
  const location = useLocation();
  const sidebarRef = useRef<HTMLElement | null>(null);
  const navigationButtonRef = useRef<HTMLButtonElement | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {try{return localStorage.getItem('tedx-admin-sidebar')==='collapsed';}catch{return false;}});
  const [navQuery,setNavQuery] = useState(''); // desktop
  const [desktopNavigation, setDesktopNavigation] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const viewport = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktopNavigation(viewport.matches);
    viewport.addEventListener('change', update);
    return () => viewport.removeEventListener('change', update);
  }, []);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Real-time 2FA Enforcement Check
  const [totpError, setTotpError] = useState('');
  const [totpAttempt, setTotpAttempt] = useState(0);
  const [totpChecked, setTotpChecked] = useState(false);
  const [totpActive, setTotpActive] = useState<boolean>(Boolean(user?.totpEnabled));

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setTotpChecked(false);
    setTotpError('');
    adminFetch('/.netlify/functions/admin-totp', {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
    }).then(async res => {
      const data = await res.json();
      if (!res.ok || typeof data.totpEnabled !== 'boolean') throw new Error(data.error || 'Unable to verify two-factor authentication.');
      if (controller.signal.aborted) return;
      setTotpActive(data.totpEnabled);
      updateUser?.({ totpEnabled: data.totpEnabled, pageAccess: data.pageAccess ?? null });
      setTotpChecked(true);
    }).catch(err => {
      if (!controller.signal.aborted) setTotpError(err instanceof Error ? err.message : 'Unable to verify your session.');
    });
    return () => controller.abort();
  }, [token, updateUser, totpAttempt]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape' && sidebarOpen) { setSidebarOpen(false); navigationButtonRef.current?.focus(); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [sidebarOpen]);

  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 1023px)');
    const update = () => {
      const aside = sidebarRef.current;
      if (!aside) return;
      const hidden = viewport.matches && !sidebarOpen;
      aside.toggleAttribute('inert', hidden);
      aside.setAttribute('aria-hidden', String(hidden));
      if (viewport.matches && sidebarOpen) aside.querySelector<HTMLButtonElement>('button')?.focus();
    };
    update(); viewport.addEventListener('change', update);
    return () => viewport.removeEventListener('change', update);
  }, [sidebarOpen,totpChecked,location.pathname,user?.role,user?.pageAccess]);

  useEffect(() => {
    setLastRefreshed(new Date());
  }, [location.pathname]);

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!totpChecked) {
    return <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center gap-4" role="status">
      <p>{totpError || 'Verifying your admin session...'}</p>
      {totpError && <button onClick={() => setTotpAttempt(value => value + 1)} className="rounded-lg bg-ted-red px-4 py-2">Retry verification</button>}
      {totpError && <button onClick={logout} className="text-gray-400">Back to login</button>}
    </div>;
  }

  // ── Mandatory Two-Factor Authentication Enforcement Gate ──
  if (!totpActive && totpChecked) {
    return (
      <MandatoryTotpSetupGate
        onActivated={() => {
          setTotpActive(true);
          if (updateUser) updateUser({ totpEnabled: true });
        }}
      />
    );
  }

  if (location.pathname.replace(/\/$/, '') === '/admin/scan') return <Navigate to={{pathname:'/admin/scanner',search:location.search,hash:location.hash}} replace />;

  if (user?.role === 'Check-in Scanner' && location.pathname !== '/admin/scanner') {
    return <Navigate to="/admin/scanner" replace />;
  }

  if (!canAccessAdminRoute(user?.role, location.pathname, user?.pageAccess)) {
    const landing=adminLandingPage(user?.role,user?.pageAccess);
    return landing ? <Navigate to={landing} replace /> : <div className="p-8 bg-zinc-950 text-white">No dashboard pages are assigned. Contact a Super Admin.<button onClick={logout} className="block mt-4">Sign out</button></div>;
  }

  const isActive = (path: string) => location.pathname.replace(/\/$/, '') === path;
  const isPartnerPresentation = isActive('/admin/partner-presentation');

  const studioSelected = isActive('/admin/organizer-registrations') && new URLSearchParams(location.search).get('view') === 'role-studio';
  const getPageTitle = () => {
    if (studioSelected) return 'Role Studio';
    const pathMap: Record<string, string> = {
      '/admin': 'Dashboard Overview',
      '/admin/operations': 'Operations Centre',
      '/admin/tasks': 'Tasks & Deadlines',
      '/admin/registrations': 'Registrations',
      '/admin/unpaid': 'Unpaid & Abandoned',
      '/admin/promo-codes': 'Promo Codes',
      '/admin/issue-ticket': 'Issue Ticket',
      '/admin/broadcast': 'Broadcast Email',
      '/admin/sponsor-outreach': 'Partnership Outreach',
      '/admin/sponsor-pipeline': 'Legacy Partner Tracker',
      '/admin/sponsor-call-requests': 'Partner Enquiries',
      '/admin/invoices': 'Invoice Management',
      '/admin/email-logs': 'Email Logs',
      '/admin/inventory': 'Ticket Inventory',
      '/admin/scanner': 'Scanner Tools',
      '/admin/site-settings': 'Conference Settings',
      '/admin/page-controls': 'Page Controls',
      '/admin/speakers': 'Speakers Management',
      '/admin/team-registry': 'Team Registry',
      '/admin/invitations': 'Invitation Tokens',
      '/admin/interview-slots': 'Interview Slots',
      '/admin/team-onboarding': 'Team Onboarding',
      '/admin/team-communications': 'Team Communications',
      '/admin/whatsapp': 'WhatsApp Workspace',
      '/admin/sponsorship': 'Partnerships Workspace',
      '/admin/partner-presentation': ADMIN_PAGE_LABELS['/admin/partner-presentation'],
      '/admin/curation': 'Curation Workspace',
      '/admin/organizer-registrations': 'Organizer Registrations',
      '/admin/admin-users': 'Administrator Users',
      '/admin/smtp-settings': 'SMTP Profiles',
      '/admin/audit-logs': 'System Logs',
      '/admin/schedule-builder': 'Schedule Builder',
      '/admin/newsletter': 'Newsletter Subscribers',
      '/admin/contact-messages': 'Contact Messages',
      '/admin/webhooks': 'Developer Webhooks',
    };
    return pathMap[location.pathname] || 'Admin Panel';
  };

  const allMenuItems = [
    { path: '/admin', icon: LayoutDashboard, label: 'Overview', roles: ['Super Admin', 'Read-only Viewer', 'Ticketing Manager', 'Content Manager', 'Communications Lead'] },
    { path:'/admin/operations',icon:LayoutDashboard,label:'Operations Centre',roles:[] },
    { path:'/admin/tasks',icon:Briefcase,label:'Tasks & Deadlines',roles:[] },
    { path: '/admin/registrations', icon: Users, label: 'Registrations', roles: ['Super Admin', 'Read-only Viewer', 'Ticketing Manager'] },
    { path: '/admin/unpaid', icon: CreditCard, label: 'Unpaid & Abandoned', roles: ['Super Admin', 'Read-only Viewer', 'Ticketing Manager'] },
    { path: '/admin/promo-codes', icon: Tags, label: 'Promo Codes', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/issue-ticket', icon: Ticket, label: 'Issue Ticket', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/broadcast', icon: Mail, label: 'Broadcast', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/sponsor-outreach', icon: Mail, label: 'Partnership Outreach', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/sponsor-call-requests', icon: Contact, label: 'Call Requests', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/sponsor-pipeline', icon: Building2, label: 'Legacy Partner Tracker', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/invoices', icon: FileText, label: 'Invoices', roles: ['Super Admin', 'Read-only Viewer'] },
    { path: '/admin/email-logs', icon: MailCheck, label: 'Email Logs', roles: ['Super Admin'] },
    { path: '/admin/inventory', icon: Package, label: 'Inventory', roles: ['Super Admin'] },
    { path: '/admin/scanner', icon: QrCode, label: 'Scanner Tools', roles: ['Super Admin', 'Check-in Scanner'] },
    { path: '/admin/site-settings', icon: Settings2, label: 'Website Settings', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/page-controls', icon: PanelTop, label: 'Page Controls', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/schedule-builder', icon: CalendarClock, label: 'Schedule Builder', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/speakers', icon: Mic, label: `Speakers ${conferenceYear}`, roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/team-registry', icon: Contact, label: 'Team Registry', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/invitations', icon: KeyRound, label: 'Invitations', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/interview-slots', icon: CalendarClock, label: 'Interview Slots', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/sponsorship', icon: Building2, label: 'Partnerships Workspace', roles: ['Super Admin','Sponsorship Team'] },
    { path: '/admin/partner-presentation', icon: Presentation, label: ADMIN_PAGE_LABELS['/admin/partner-presentation'], roles: ['Super Admin'] },
    { path: '/admin/curation', icon: Mic, label: 'Curation Workspace', roles: ['Super Admin','Curation Team'] },
    { path: '/admin/whatsapp', icon: MessageSquare, label: 'WhatsApp Workspace', roles: ['Super Admin'] },
    { path: '/admin/team-communications', icon: Mail, label: 'Team Communications', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/team-onboarding', icon: Users, label: 'Team Onboarding', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/organizer-registrations', icon: FileText, label: 'Organizer Files', roles: ['Super Admin'] },
    { path: '/admin/organizer-registrations', search: '?view=role-studio', icon: KeyRound, label: 'Role Studio', roles: ['Super Admin'] },
    { path: '/admin/newsletter', icon: Newspaper, label: 'Newsletter Subs', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/contact-messages', icon: MessageSquare, label: 'Contact Msgs', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/webhooks', icon: Webhook, label: 'Dev Webhooks', roles: ['Super Admin'] },
    { path: '/admin/admin-users', icon: UserCog, label: 'Admin Users', roles: ['Super Admin'] },
    { path: '/admin/smtp-settings', icon: ServerCog, label: 'SMTP Profiles', roles: ['Super Admin'] },
    { path: '/admin/audit-logs', icon: History, label: 'System Logs', roles: ['Super Admin'] },
  ];

  const hasCuration=canAccessAdminRoute(user?.role,'/admin/curation',user?.pageAccess);
  const hasPartnerships=canAccessAdminRoute(user?.role,'/admin/sponsorship',user?.pageAccess);
  const menuItems = allMenuItems.filter(item => canAccessAdminRoute(user?.role, item.path, user?.pageAccess) && !(hasPartnerships&&['/admin/sponsor-outreach','/admin/sponsor-pipeline','/admin/sponsor-call-requests'].includes(item.path)) && !(hasCuration&&item.path==='/admin/speakers'));

  const sidebarCompact = sidebarCollapsed && desktopNavigation;
  const sidebarWidth = sidebarCompact ? 'w-[72px]' : 'w-64';

  const renderNavItem = (item: typeof allMenuItems[0]) => {
    const active = item.path === '/admin/organizer-registrations'
      ? isActive(item.path) && studioSelected === Boolean(item.search) : isActive(item.path);
    const Icon = item.icon;
    return (
      <Link
        key={item.path + (item.search ?? '')}
        to={item.path + (item.search ?? '')}
        onClick={() => setSidebarOpen(false)}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        title={sidebarCompact ? item.label : undefined}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative ${active
            ? 'bg-ted-red/15 text-ted-red shadow-[inset_0_0_0_1px_rgba(230,43,30,0.2)]'
            : 'text-gray-400 hover:bg-zinc-800/80 hover:text-white'
          } ${sidebarCompact ? 'justify-center' : ''}`}
      >
        <Icon size={18} className={`shrink-0 ${active ? 'text-ted-red' : ''}`} />
        {!sidebarCompact && <span>{item.label}</span>}
        {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-ted-red rounded-r-full" />}
        {/* Tooltip for collapsed state */}
        {sidebarCompact && (
          <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-zinc-800 text-white text-xs rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 shadow-lg border border-zinc-700">
            {item.label}
          </span>
        )}
      </Link>
    );
  };

  return (
    <ToastProvider>
      <div className="admin-shell flex h-[100dvh] bg-[#080808] text-white overflow-hidden">
        <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:bg-zinc-900 focus:p-3">Skip to workspace</a>
        {/* Mobile Overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside ref={sidebarRef} aria-label="Admin navigation" onKeyDown={event => {
          if (!sidebarOpen || !window.matchMedia('(max-width: 1023px)').matches || event.key !== 'Tab') return;
          const elements = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),summary') || []).filter(element => element.getClientRects().length > 0);
          const first = elements[0]; const last = elements.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }} className={`
        ${sidebarWidth}
        bg-zinc-950 border-r border-zinc-800/80 flex flex-col
        transition-all duration-300 ease-in-out shrink-0
        fixed lg:relative inset-y-0 left-0 z-50
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        ${sidebarCompact ? 'lg:w-[72px]' : 'lg:w-64 w-72'}
      `}>
          {/* Brand Header */}
          <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div className={`flex items-center gap-2 overflow-hidden ${sidebarCompact ? 'justify-center w-full' : ''}`}>
              {sidebarCompact ? (
                <span className="font-black text-lg text-ted-red">T</span>
              ) : (
                <>
                  <span className="font-black text-lg tracking-tight whitespace-nowrap"><span className="text-ted-red">TEDx</span>Amman</span>
                  <span className="px-1.5 py-0.5 text-[9px] bg-red-900/30 text-ted-red rounded font-bold shrink-0">ADMIN</span>
                </>
              )}
            </div>
            {/* Mobile close */}
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden w-11 h-11 inline-flex items-center justify-center text-gray-400 hover:text-white"
              aria-label="Close admin navigation"
            >
              <X size={20} />
            </button>
          </div>

          {/* User Info */}
          {!sidebarCompact && (
            <div className="px-4 py-3 border-b border-zinc-800/50">
              <p className="text-xs text-gray-500">
                Welcome, <span className="font-semibold text-gray-300">{user?.username}</span>
              </p>
              <p className="text-[10px] text-gray-600 mt-0.5">
                Role: <span className="text-red-300 font-medium">{user?.role==='Sponsorship Team'?'Partnerships Team':user?.role}</span>
              </p>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto scrollbar-thin">
            {!sidebarCompact&&<label className="block mb-3"><span className="sr-only">Find an admin workspace</span><input type="search" className="ops-search !text-xs" placeholder="Find a workspace…" value={navQuery} onChange={e=>setNavQuery(e.target.value)}/></label>}
            {sidebarCompact || navQuery ? menuItems.filter(item=>item.label.toLowerCase().includes(navQuery.toLowerCase())).map(renderNavItem) : <>
              {menuItems.filter(item=>['/admin','/admin/operations','/admin/tasks'].includes(item.path)).map(renderNavItem)}
              {ADMIN_WORKSPACE_GROUPS.filter(group=>group.id!=='daily').map(group=>{const items=menuItems.filter(item=>(group.paths as readonly string[]).includes(item.path.split('/').at(-1)!));return items.length ? <details key={group.label} open={items.some(item=>isActive(item.path))} className="py-1"><summary className="cursor-pointer text-[11px] uppercase tracking-wide font-semibold text-gray-400 px-3 py-3 hover:text-white">{group.label}</summary><div className="space-y-0.5">{items.map(renderNavItem)}</div></details>:null;})}
            </>}
            {navQuery&&!menuItems.some(item=>item.label.toLowerCase().includes(navQuery.toLowerCase()))&&<div className="p-3 text-xs text-zinc-400"><p>No matching workspaces.</p><button className="mt-2 min-h-11 text-red-300" onClick={()=>setNavQuery('')}>Clear search</button></div>}
          </nav>

          {/* Bottom Actions */}
          <div className="p-3 border-t border-zinc-800/80 space-y-1">
            <Link to="/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 py-2 text-xs text-gray-500 hover:text-white" aria-label="View public website">{sidebarCompact?<PanelTop size={16}/>:<>View public website <PanelTop size={13}/></>}</Link>
            {/* Collapse Toggle (desktop only) */}
            <button
              onClick={() => {const next=!sidebarCompact;setSidebarCollapsed(next);setNavQuery('');try{localStorage.setItem('tedx-admin-sidebar',next?'collapsed':'expanded');}catch{/* In-memory preference remains available. */}}}
              className="hidden lg:flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-gray-500 hover:bg-zinc-800/80 hover:text-white transition-colors justify-center"
              title={sidebarCompact ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={sidebarCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCompact ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              {!sidebarCompact && <span className="text-xs">Collapse</span>}
            </button>

            <button
              onClick={logout}
              title={sidebarCompact ? 'Logout' : undefined} aria-label="Logout"
              className={`flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-gray-400 hover:bg-red-950/50 hover:text-red-400 transition-colors ${sidebarCompact ? 'justify-center' : ''}`}
            >
              <LogOut size={18} />
              {!sidebarCompact && <span>Logout</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1 flex flex-col overflow-hidden">
          {/* Top Header Bar */}
          <header className="h-14 bg-zinc-950/90 backdrop-blur-sm border-b border-zinc-800/50 flex items-center justify-between px-4 lg:px-6 shrink-0 z-30">
            <div className="flex items-center gap-3">
              {/* Mobile hamburger */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden w-11 h-11 inline-flex items-center justify-center text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                aria-label="Open admin navigation" ref={navigationButtonRef} aria-expanded={sidebarOpen}
              >
                <Menu size={20} />
              </button>
              <div>
                <h1 className={`text-sm lg:text-base font-bold text-white ${isPartnerPresentation ? '!whitespace-normal leading-tight' : ''}`}>{getPageTitle()}</h1>
                <p className="text-[10px] text-gray-400 hidden sm:block font-medium">
                  {isPartnerPresentation ? 'TEDxAmman 2025 archive' : <>
                    TEDxAmman {conferenceYear} Admin Panel &middot;{' '}
                    <span className="text-ted-red font-bold">
                      {settings.dateSurpriseMode ? "🎁 2027 Surprise Date Active" : formatConferenceDate(settings)}
                    </span>
                  </>}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Last refreshed indicator */}
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-gray-500">
                <Clock size={12} />
                <span>Opened: {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              {/* Search Button */}
              {!['Sponsorship Team','Curation Team'].includes(user?.role||'')&&<button
                onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-gray-400 hover:text-white hover:border-zinc-700 transition-colors"
              >
                <Search size={14} />
                <span className="text-xs">Search...</span>
                <div className="flex items-center gap-0.5 ml-2">
                  <kbd className="bg-zinc-800 rounded px-1.5 py-0.5 text-[10px] font-sans">⌘</kbd>
                  <kbd className="bg-zinc-800 rounded px-1.5 py-0.5 text-[10px] font-sans">K</kbd>
                </div>
              </button>}

              {/* Refresh */}
              <button
                onClick={() => {
                  if (window.confirm('Reload this dashboard page? Any unsaved changes will be lost.')) window.location.reload();
                }}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                title="Reload dashboard page" aria-label="Reload dashboard page"
              >
                <RefreshCw size={16} />
              </button>

              {/* Mobile search button */}
              {!['Sponsorship Team','Curation Team'].includes(user?.role||'')&&<button
                onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors md:hidden"
                title="Search" aria-label="Search dashboard"
              >
                <Search size={16} />
              </button>}

              {/* Mobile user badge */}
              {!isPartnerPresentation && <div className="hidden min-[390px]:flex lg:hidden items-center gap-2 px-2 py-1 bg-zinc-900 rounded-lg border border-zinc-800">
                <div className="w-6 h-6 rounded-full bg-ted-red/20 flex items-center justify-center text-ted-red text-xs font-bold">
                  {user?.username?.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs text-gray-300 font-medium max-w-[80px] truncate">{user?.username}</span>
              </div>}
            </div>
          </header>

          {!['Sponsorship Team','Curation Team'].includes(user?.role||'')&&<OmniSearch />}

          {/* Page Content */}
          <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto bg-[#0e0e10] relative">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-ted-red/5 via-[#0e0e10] to-[#0e0e10] pointer-events-none opacity-50" />
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
                className="relative z-10 p-4 sm:p-6 lg:p-8 min-h-full max-w-[1680px] w-full mx-auto"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
