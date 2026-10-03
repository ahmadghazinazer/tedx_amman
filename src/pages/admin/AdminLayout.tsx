import { adminFetch } from '../../utils/admin-fetch';
import { canAccessAdminRoute } from '../../utils/admin-permissions';
import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { motion, AnimatePresence } from 'framer-motion';

import MandatoryTotpSetupGate from '../../components/admin/MandatoryTotpSetupGate';
import OmniSearch from '../../components/admin/OmniSearch';

export default function AdminLayout() {
  const { isAuthenticated, user, logout, token, updateUser } = useAdminAuth();
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // desktop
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
      updateUser?.({ totpEnabled: data.totpEnabled });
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

  if (user?.role === 'Check-in Scanner' && location.pathname !== '/admin/scanner') {
    return <Navigate to="/admin/scanner" replace />;
  }

  const readOnlyPaths = ['/admin', '/admin/registrations', '/admin/unpaid', '/admin/invoices'];
  if (user?.role === 'Read-only Viewer' && !readOnlyPaths.includes(location.pathname)) {
    return <Navigate to="/admin" replace />;
  }

  const isActive = (path: string) => location.pathname.replace(/\/$/, '') === path;

  const getPageTitle = () => {
    const pathMap: Record<string, string> = {
      '/admin': 'Dashboard Overview',
      '/admin/registrations': 'Registrations',
      '/admin/unpaid': 'Unpaid & Abandoned',
      '/admin/promo-codes': 'Promo Codes',
      '/admin/issue-ticket': 'Issue Ticket',
      '/admin/broadcast': 'Broadcast Email',
      '/admin/sponsor-outreach': 'Sponsor Outreach',
      '/admin/sponsor-pipeline': 'Sponsor Pipeline CRM',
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
    { path: '/admin/registrations', icon: Users, label: 'Registrations', roles: ['Super Admin', 'Read-only Viewer', 'Ticketing Manager'] },
    { path: '/admin/unpaid', icon: CreditCard, label: 'Unpaid & Abandoned', roles: ['Super Admin', 'Read-only Viewer', 'Ticketing Manager'] },
    { path: '/admin/promo-codes', icon: Tags, label: 'Promo Codes', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/issue-ticket', icon: Ticket, label: 'Issue Ticket', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/broadcast', icon: Mail, label: 'Broadcast', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/sponsor-outreach', icon: Mail, label: 'Sponsor Outreach', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/sponsor-pipeline', icon: Building2, label: 'Sponsor Pipeline', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/invoices', icon: FileText, label: 'Invoices', roles: ['Super Admin', 'Read-only Viewer'] },
    { path: '/admin/email-logs', icon: MailCheck, label: 'Email Logs', roles: ['Super Admin'] },
    { path: '/admin/inventory', icon: Package, label: 'Inventory', roles: ['Super Admin'] },
    { path: '/admin/scanner', icon: QrCode, label: 'Scanner Tools', roles: ['Super Admin', 'Check-in Scanner'] },
    { path: '/admin/site-settings', icon: Settings2, label: 'Website Settings', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/page-controls', icon: PanelTop, label: 'Page Controls', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/schedule-builder', icon: CalendarClock, label: 'Schedule Builder', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/speakers', icon: Mic, label: 'Speakers 2027', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/team-registry', icon: Contact, label: 'Team Registry', roles: ['Super Admin', 'Content Manager'] },
    { path: '/admin/invitations', icon: KeyRound, label: 'Invitations', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/interview-slots', icon: CalendarClock, label: 'Interview Slots', roles: ['Super Admin', 'Ticketing Manager'] },
    { path: '/admin/organizer-registrations', icon: FileText, label: 'Organizer Files', roles: ['Super Admin'] },
    { path: '/admin/newsletter', icon: Newspaper, label: 'Newsletter Subs', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/contact-messages', icon: MessageSquare, label: 'Contact Msgs', roles: ['Super Admin', 'Communications Lead'] },
    { path: '/admin/webhooks', icon: Webhook, label: 'Dev Webhooks', roles: ['Super Admin'] },
    { path: '/admin/admin-users', icon: UserCog, label: 'Admin Users', roles: ['Super Admin'] },
    { path: '/admin/smtp-settings', icon: ServerCog, label: 'SMTP Profiles', roles: ['Super Admin'] },
    { path: '/admin/audit-logs', icon: History, label: 'System Logs', roles: ['Super Admin'] },
  ];

  const menuItems = allMenuItems.filter(item => canAccessAdminRoute(user?.role, item.path));
  const currentMenuItem = allMenuItems.find(item => item.path === location.pathname.replace(/\/$/, ''));
  if (currentMenuItem && !canAccessAdminRoute(user?.role, currentMenuItem.path)) {
    return <Navigate to="/admin" replace />;
  }

  const sidebarWidth = sidebarCollapsed ? 'w-[72px]' : 'w-64';

  const renderNavItem = (item: typeof allMenuItems[0]) => {
    const active = isActive(item.path);
    const Icon = item.icon;
    return (
      <Link
        key={item.path}
        to={item.path}
        title={sidebarCollapsed ? item.label : undefined}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative ${active
            ? 'bg-ted-red/15 text-ted-red shadow-[inset_0_0_0_1px_rgba(230,43,30,0.2)]'
            : 'text-gray-400 hover:bg-zinc-800/80 hover:text-white'
          } ${sidebarCollapsed ? 'justify-center' : ''}`}
      >
        <Icon size={18} className={`shrink-0 ${active ? 'text-ted-red' : ''}`} />
        {!sidebarCollapsed && <span>{item.label}</span>}
        {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-ted-red rounded-r-full" />}
        {/* Tooltip for collapsed state */}
        {sidebarCollapsed && (
          <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-zinc-800 text-white text-xs rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 shadow-lg border border-zinc-700">
            {item.label}
          </span>
        )}
      </Link>
    );
  };

  return (
    <ToastProvider>
      <div className="flex h-[100dvh] bg-[#0a0a0a] text-white overflow-hidden">
        {/* Mobile Overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside className={`
        ${sidebarWidth}
        bg-zinc-950 border-r border-zinc-800/80 flex flex-col
        transition-all duration-300 ease-in-out shrink-0
        fixed lg:relative inset-y-0 left-0 z-50
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64 w-72'}
      `}>
          {/* Brand Header */}
          <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div className={`flex items-center gap-2 overflow-hidden ${sidebarCollapsed ? 'justify-center w-full' : ''}`}>
              {sidebarCollapsed ? (
                <span className="font-black text-lg text-ted-red">T</span>
              ) : (
                <>
                  <span className="font-black text-lg tracking-tight whitespace-nowrap">TEDx<span className="text-ted-red">Amman</span></span>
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
          {!sidebarCollapsed && (
            <div className="px-4 py-3 border-b border-zinc-800/50">
              <p className="text-xs text-gray-500">
                Welcome, <span className="font-semibold text-gray-300">{user?.username}</span>
              </p>
              <p className="text-[10px] text-gray-600 mt-0.5">
                Role: <span className="text-blue-400 font-medium">{user?.role}</span>
              </p>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto scrollbar-thin">
            {menuItems.map(renderNavItem)}
          </nav>

          {/* Bottom Actions */}
          <div className="p-3 border-t border-zinc-800/80 space-y-1">
            {/* Collapse Toggle (desktop only) */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-gray-500 hover:bg-zinc-800/80 hover:text-white transition-colors justify-center"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              {!sidebarCollapsed && <span className="text-xs">Collapse</span>}
            </button>

            <button
              onClick={logout}
              title={sidebarCollapsed ? 'Logout' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-gray-400 hover:bg-red-950/50 hover:text-red-400 transition-colors ${sidebarCollapsed ? 'justify-center' : ''}`}
            >
              <LogOut size={18} />
              {!sidebarCollapsed && <span>Logout</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Header Bar */}
          <header className="h-14 bg-zinc-950/90 backdrop-blur-sm border-b border-zinc-800/50 flex items-center justify-between px-4 lg:px-6 shrink-0 z-30">
            <div className="flex items-center gap-3">
              {/* Mobile hamburger */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden w-11 h-11 inline-flex items-center justify-center text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                aria-label="Open admin navigation"
              >
                <Menu size={20} />
              </button>
              <div>
                <h1 className="text-sm lg:text-base font-bold text-white">{getPageTitle()}</h1>
                <p className="text-[10px] text-gray-400 hidden sm:block font-medium">
                  TEDxAmman {conferenceYear} Admin Panel &middot;{' '}
                  <span className="text-ted-red font-bold">
                    {settings.dateSurpriseMode ? "🎁 2027 Surprise Date Active" : formatConferenceDate(settings)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Last refreshed indicator */}
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-gray-500">
                <Clock size={12} />
                <span>Last: {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              {/* Search Button */}
              <button
                onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-gray-400 hover:text-white hover:border-zinc-700 transition-colors"
              >
                <Search size={14} />
                <span className="text-xs">Search...</span>
                <div className="flex items-center gap-0.5 ml-2">
                  <kbd className="bg-zinc-800 rounded px-1.5 py-0.5 text-[10px] font-sans">⌘</kbd>
                  <kbd className="bg-zinc-800 rounded px-1.5 py-0.5 text-[10px] font-sans">K</kbd>
                </div>
              </button>

              {/* Refresh */}
              <button
                onClick={() => {
                  setLastRefreshed(new Date());
                  window.location.reload();
                }}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
                title="Refresh data"
              >
                <RefreshCw size={16} />
              </button>

              {/* Mobile search button */}
              <button
                onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors md:hidden"
                title="Search"
              >
                <Search size={16} />
              </button>

              {/* Mobile user badge */}
              <div className="hidden min-[390px]:flex lg:hidden items-center gap-2 px-2 py-1 bg-zinc-900 rounded-lg border border-zinc-800">
                <div className="w-6 h-6 rounded-full bg-ted-red/20 flex items-center justify-center text-ted-red text-xs font-bold">
                  {user?.username?.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs text-gray-300 font-medium max-w-[80px] truncate">{user?.username}</span>
              </div>
            </div>
          </header>

          <OmniSearch />

          {/* Page Content */}
          <main className="flex-1 overflow-y-auto bg-[#121212] relative">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-ted-red/5 via-[#121212] to-[#121212] pointer-events-none opacity-50" />
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="relative z-10 p-4 sm:p-6 lg:p-8 min-h-full"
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
