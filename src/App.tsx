import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Helmet, HelmetProvider } from 'react-helmet-async';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatLauncher from './components/ChatLauncher';
import ErrorBoundary from './components/ErrorBoundary';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { SiteSettingsProvider, useSiteSettings } from './context/SiteSettingsContext';

const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Speakers = lazy(() => import('./pages/Speakers'));
const Schedule = lazy(() => import('./pages/Schedule'));
const Tickets = lazy(() => import('./pages/Tickets'));
const PastTalks = lazy(() => import('./pages/PastTalks'));
const Sponsors = lazy(() => import('./pages/Sponsors'));
const Contact = lazy(() => import('./pages/Contact'));
const Location = lazy(() => import('./pages/Location'));
const JoinTeam = lazy(() => import('./pages/JoinTeam'));
const Gathering = lazy(() => import('./pages/Gathering'));
const FAQ = lazy(() => import('./pages/FAQ'));
const HappyNewYear = lazy(() => import('./pages/HappyNewYear'));
const Legal = lazy(() => import('./pages/Legal'));
const OurTeam = lazy(() => import('./pages/OurTeam'));
const PublishTalk = lazy(() => import('./pages/PublishTalk'));
const SpeakerNomination = lazy(() => import('./pages/SpeakerNomination'));
const DeadSea = lazy(() => import('./pages/DeadSea'));
const ComingSoon = lazy(() => import('./pages/ComingSoon'));
const Invitation = lazy(() => import('./pages/Invitation'));
const OrganizerInvitation = lazy(() => import('./pages/OrganizerInvitation'));
const RoleStudio = lazy(() => import('./pages/RoleStudio'));
const InterviewInvitation = lazy(() => import('./pages/InterviewInvitation'));
const Theme = lazy(() => import('./pages/Theme'));
const Legacy2025 = lazy(() => import('./pages/Legacy2025'));
const Media = lazy(() => import('./pages/Media'));
const AIAgent = lazy(() => import('./pages/AIAgent'));
const NotFound = lazy(() => import('./pages/NotFound'));
const PageUnavailable = lazy(() => import('./pages/PageUnavailable'));

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminPasswordReset = lazy(() => import('./pages/admin/AdminPasswordReset'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const OperationsCentre = lazy(() => import('./pages/admin/OperationsCentre'));
const OperationsTasks = lazy(() => import('./pages/admin/OperationsTasks'));
const Registrations = lazy(() => import('./pages/admin/Registrations'));
const UnpaidRegistrations = lazy(() => import('./pages/admin/UnpaidRegistrations'));
const PromoCodes = lazy(() => import('./pages/admin/PromoCodes'));
const TicketGenerator = lazy(() => import('./pages/admin/TicketGenerator'));
const AuditLogs = lazy(() => import('./pages/admin/AuditLogs'));
const Broadcast = lazy(() => import('./pages/admin/Broadcast'));
const InvoiceManagement = lazy(() => import('./pages/admin/InvoiceManagement'));
const EmailLogs = lazy(() => import('./pages/admin/EmailLogs'));
const TicketInventory = lazy(() => import('./pages/admin/TicketInventory'));
const SponsorOutreach = lazy(() => import('./pages/admin/SponsorOutreach'));
const SponsorCallRequests = lazy(() => import('./pages/admin/SponsorCallRequests'));
const SponsorPipeline = lazy(() => import('./pages/admin/SponsorPipeline'));
const Kiosk = lazy(() => import('./pages/admin/Kiosk'));
const Scanner = lazy(() => import('./pages/Scanner'));
const SiteSettingsPage = lazy(() => import('./pages/admin/SiteSettings'));
const InvitationManagement = lazy(() => import('./pages/admin/InvitationManagement'));
const PageManagement = lazy(() => import('./pages/admin/PageManagement'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const TeamManagement = lazy(() => import('./pages/admin/TeamManagement'));
const SpeakerManagement = lazy(() => import('./pages/admin/SpeakerManagement'));
const ScheduleBuilder = lazy(() => import('./pages/admin/ScheduleBuilder'));
const Webhooks = lazy(() => import('./pages/admin/Webhooks'));
const SmtpSettings = lazy(() => import('./pages/admin/SmtpSettings'));
const InterviewSlots = lazy(() => import('./pages/admin/InterviewSlots'));
const SponsorshipWorkspace = lazy(() => import('./pages/admin/SponsorshipWorkspace'));
const PartnerPresentation = lazy(() => import('./pages/admin/PartnerPresentation'));
const SponsorAccountActivate = lazy(() => import('./pages/admin/SponsorAccountActivate'));
const CurationWorkspace = lazy(() => import('./pages/admin/CurationWorkspace'));
const CurationAccountActivate = lazy(() => import('./pages/admin/CurationAccountActivate'));
const WhatsAppWorkspace = lazy(() => import('./pages/admin/WhatsAppWorkspace'));
const TeamCommunications = lazy(() => import('./pages/admin/TeamCommunications'));
const TeamOnboarding = lazy(() => import('./pages/admin/TeamOnboarding'));
const NewsletterAdmin = lazy(() => import('./pages/admin/NewsletterAdmin'));
const ContactMessagesAdmin = lazy(() => import('./pages/admin/ContactMessagesAdmin'));
const OrganizerRegistrations = lazy(() => import('./pages/admin/OrganizerRegistrations'));

const PageLoader = () => (
  <div className="min-h-screen bg-[#030303] flex items-center justify-center">
    <div className="flex flex-col items-center gap-4">
      <div className="w-12 h-12 border-2 border-[#e62b1e]/20 border-t-[#e62b1e] rounded-full animate-spin" />
      <p className="text-gray-500 text-sm font-medium tracking-wider uppercase">Loading</p>
    </div>
  </div>
);

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      let observer: MutationObserver | undefined;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const reachSection = () => {
        const target = document.getElementById(id);
        if (!target) return false;
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
        observer?.disconnect();
        if (timeout) clearTimeout(timeout);
        return true;
      };
      // Route pages are lazy-loaded, so the anchor may appear after navigation.
      if (!reachSection()) {
        observer = new MutationObserver(reachSection);
        observer.observe(document.body, { childList: true, subtree: true });
        timeout = setTimeout(() => observer?.disconnect(), 5000);
      }
      return () => { observer?.disconnect(); if (timeout) clearTimeout(timeout); };
    }
    const html = document.documentElement;
    const previous = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      html.style.scrollBehavior = previous;
    });
  }, [pathname, hash]);

  return null;
};

const AdminRoutes = () => (
  <AdminAuthProvider>
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/admin/sponsorship/activate" element={<SponsorAccountActivate />} />
        <Route path="/admin/curation/activate" element={<CurationAccountActivate />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/reset-password" element={<AdminPasswordReset />} />
        <Route path="/admin/kiosk" element={<Kiosk />} />
        <Route path="/admin/role-studio" element={<Navigate to="/admin/organizer-registrations?view=role-studio" replace />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="operations" element={<OperationsCentre />} />
          <Route path="tasks" element={<OperationsTasks />} />
          <Route path="registrations" element={<Registrations />} />
          <Route path="unpaid" element={<UnpaidRegistrations />} />
          <Route path="promo-codes" element={<PromoCodes />} />
          <Route path="issue-ticket" element={<TicketGenerator />} />
          <Route path="broadcast" element={<Broadcast />} />
          <Route path="invoices" element={<InvoiceManagement />} />
          <Route path="email-logs" element={<EmailLogs />} />
          <Route path="inventory" element={<TicketInventory />} />
          <Route path="sponsor-outreach" element={<SponsorOutreach />} />
          <Route path="sponsor-call-requests" element={<SponsorCallRequests />} />
          <Route path="sponsor-pipeline" element={<SponsorPipeline />} />
          <Route path="scanner" element={<Scanner />} />
          <Route path="scan" element={<Navigate to="/admin/scanner" replace />} />
          <Route path="site-settings" element={<SiteSettingsPage />} />
          <Route path="page-controls" element={<PageManagement />} />
          <Route path="schedule-builder" element={<ScheduleBuilder />} />
          <Route path="webhooks" element={<Webhooks />} />
          <Route path="invitations" element={<InvitationManagement />} />
          <Route path="interview-slots" element={<InterviewSlots />} />
          <Route path="sponsorship" element={<SponsorshipWorkspace />} />
          <Route path="partner-presentation" element={<PartnerPresentation />} />
          <Route path="curation" element={<CurationWorkspace />} />
          <Route path="whatsapp" element={<WhatsAppWorkspace />} />
          <Route path="team-communications" element={<TeamCommunications />} />
          <Route path="team-onboarding" element={<TeamOnboarding />} />
          <Route path="newsletter" element={<NewsletterAdmin />} />
          <Route path="contact-messages" element={<ContactMessagesAdmin />} />
          <Route path="organizer-registrations" element={<OrganizerRegistrations />} />
          <Route path="admin-users" element={<AdminUsers />} />
          <Route path="team-registry" element={<TeamManagement />} />
          <Route path="speakers" element={<SpeakerManagement />} />
          <Route path="smtp-settings" element={<SmtpSettings />} />
          <Route path="audit-logs" element={<AuditLogs />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  </AdminAuthProvider>
);

function TeamAlias() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/ourteam', search, hash }} replace />;
}

const PublicRoutes = () => (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/about" element={<About />} />
    <Route path="/speakers" element={<Speakers />} />
    <Route path="/schedule" element={<Schedule />} />
    <Route path="/tickets" element={<Tickets />} />
    <Route path="/past-talks" element={<PastTalks />} />
    <Route path="/sponsors" element={<Sponsors />} />
    <Route path="/contact" element={<Contact />} />
    <Route path="/location" element={<Location />} />
    <Route path="/join-team" element={<JoinTeam />} />
    <Route path="/gathering" element={<Gathering />} />
    <Route path="/tedx-workshop-registration" element={<Navigate to="/gathering" replace />} />
    <Route path="/faq" element={<FAQ />} />
    <Route path="/happynewyear" element={<HappyNewYear />} />
    <Route path="/legal" element={<Legal />} />
    <Route path="/ourteam" element={<OurTeam />} />
    <Route path="/our-team" element={<TeamAlias />} />
    <Route path="/team" element={<TeamAlias />} />
    <Route path="/publishtalk" element={<PublishTalk />} />
    <Route path="/nominate" element={<SpeakerNomination />} />
    <Route path="/deadsea" element={<DeadSea />} />
    <Route path="/theme" element={<Theme />} />
    <Route path="/legacy" element={<Legacy2025 />} />
    <Route path="/media" element={<Media />} />
    <Route path="/ai-agent" element={<AIAgent />} />
    <Route path="/chat" element={<Navigate to="/ai-agent" replace />} />
    <Route path="/ai" element={<Navigate to="/ai-agent" replace />} />
    <Route path="/coming-soon" element={<ComingSoon />} />
    <Route path="/invite" element={<Invitation />} />
    <Route path="/org-invite" element={<OrganizerInvitation />} />
    <Route path="/interview" element={<InterviewInvitation />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

function AppContent() {
  const location = useLocation();
  const { settings, pageControls } = useSiteSettings();
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const hideChrome = ['/coming-soon', '/invite', '/org-invite', '/interview', '/ai-agent', '/chat', '/ai', '/stage-display'].includes(location.pathname);

  if (isAdminRoute) return <><Helmet><meta name="robots" content="noindex, nofollow" /><title>Admin | TEDxAmman</title></Helmet><AdminRoutes /></>;

  if (/^\/role-studio\/?$/i.test(location.pathname)) {
    return <>
      <Helmet><title>Private invitation | TEDxAmman</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <Suspense fallback={<PageLoader />}><RoleStudio /></Suspense>
    </>;
  }

  if (settings.comingSoonMode) {
    return (
      <Suspense fallback={<PageLoader />}>
        <ComingSoon />
      </Suspense>
    );
  }

  const normalizedPath = location.pathname.endsWith('/') && location.pathname.length > 1
    ? location.pathname.slice(0, -1)
    : location.pathname;

  const pageControl = pageControls.find(control => control.path === normalizedPath);
  if (pageControl?.state === 'hidden') {
    return <Suspense fallback={<PageLoader />}><NotFound /></Suspense>;
  }
  if (pageControl?.state === 'paused' || pageControl?.state === 'stopped') {
    return (
      <Suspense fallback={<PageLoader />}>
        <PageUnavailable pageName={pageControl.displayName} state={pageControl.state} message={pageControl.publicMessage} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-white text-ted-black">
      <ScrollToTop />
      {!hideChrome && <a href="#main-content" className="public-skip-link">Skip to content</a>}
      {!hideChrome && <Navbar />}
      <main id="main-content" tabIndex={-1}>
        <Suspense fallback={<PageLoader />}>
          <PublicRoutes />
        </Suspense>
      </main>
      {!hideChrome && (
        <>
          <Footer />
          {normalizedPath !== '/about' && <ChatLauncher />}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <ErrorBoundary>
        <SiteSettingsProvider>
          <Router>
            <AppContent />
          </Router>
        </SiteSettingsProvider>
      </ErrorBoundary>
    </HelmetProvider>
  );
}
