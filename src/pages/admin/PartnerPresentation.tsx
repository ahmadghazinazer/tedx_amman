import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, Maximize2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminFetch } from '../../utils/admin-fetch';
import { audienceDemoNotice, type AudienceModel2025 } from '../../content/audienceModel';
import { suggestedSelection, summarizeCommunity, type CommunitySelection } from '../../content/partnerCommunityFit';
import PartnerCommunityFit from './PartnerCommunityFit';
import PartnerCommunityComparison from './PartnerCommunityComparison';
import { AudienceBreakdown, DistinguishedGuests, EducationBreakdown, IndustryBreakdown, PartnerAudienceHighlights, AudienceMethodology } from './AudienceStatistics2025';
import { SponsorCommunityOpening, SponsorAudienceProfile, SponsorCommunityMap } from './SponsorCommunityOpening';
import { CommunityStoryCharts } from './CommunityStoryCharts';
import { DashboardArchive } from './DashboardArchive';
import { AudienceSourceNote } from './AudienceSourceNote';
import { SocialMediaReach } from './SocialMediaReach';
import { SOCIAL_MEDIA_REACH_2025 } from '../../content/socialMediaReach2025';
import { PartnerGeography2025 } from './PartnerGeography2025';
import PartnerReportPrint from './PartnerReportPrint';
import PartnerReportDownload from './PartnerReportDownload';
import type { PartnerMeetingReport } from './partnerMeetingReport';
import stageLights from '../../assets/moments/2025/roman-theatre-concert-1600.webp';
import {
  DIGITAL_METRICS_2025,
  PARTNER_PRESENTATION_2025,
  PARTNER_SECTORS_2025,
  type AudienceDimensionId,
  type PartnerSectorId,
  type PresentationSource,
} from '../../content/partnerPresentation2025';
import './PartnerPresentation.css';

const socialReachSection = { id: 'social-media-reach', label: SOCIAL_MEDIA_REACH_2025.title } as const;
const reportNav = [
  { id: 'recap', label: 'Overview' },
  { id: 'archive', label: 'Photos & films' },
  socialReachSection,
  { id: 'fit', label: 'Sponsor fit' },
  { id: 'audience', label: 'Demographics' },
  { id: 'industry', label: 'Corporate & tech' },
  { id: 'vip', label: 'Leadership' },
  { id: 'geography', label: 'Geographic reach' },
  { id: 'verification', label: 'Methodology' },
  { id: 'reach', label: 'Digital reach' },
] as const;
const digitalMetrics = DIGITAL_METRICS_2025.filter(metric => metric.data.length > 0);
const slides = reportNav.filter(section => section.id !== 'reach' || digitalMetrics.length > 0);
type Slide = typeof slides[number]['id'];
const chartChapters = [
  { id: 'map', label: 'Community map' },
  { id: 'profile', label: 'Age & gender' },
  { id: 'campus', label: 'Education' },
  { id: 'industries', label: 'Industries' },
  { id: 'reach', label: 'Reach & leadership' },
] as const;
type ChartChapter = typeof chartChapters[number]['id'];
const meetingSlides = [
  { id: 'opening', label: 'The room' },
  ...chartChapters,
  socialReachSection,
  { id: 'fit', label: 'Sponsor fit' },
] as const;
type MeetingChapter = typeof meetingSlides[number]['id'];
const mainSectionCount = reportNav.findIndex(section => section.id === 'verification');

const number = new Intl.NumberFormat('en');
const demographics = [
  { id: 'age', label: 'Age groups' },
  { id: 'gender', label: 'Gender' },
] as const;

const industryForSector: Partial<Record<PartnerSectorId, string>> = {
  finance: 'finance',
  technology: 'technology',
  'professional-services': 'consulting',
  mobility: 'travel',
  development: 'un-agencies',
};

function SourceLink({ source }: { source: PresentationSource }) {
  return <a className="p25-source" href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<ArrowUpRight aria-hidden="true" size={14} /></a>;
}

function FeaturePhoto({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return <figure className="p25-photo"><img src={src} alt={alt} loading="lazy" decoding="async" /><figcaption>{caption}</figcaption></figure>;
}

function CommunityChapter({ chapter, model, industry }: { chapter: ChartChapter; model: AudienceModel2025; industry?: string }) {
  if (chapter === 'map') return <SponsorCommunityMap model={model} />;
  if (chapter === 'profile') return <SponsorAudienceProfile model={model} />;
  return <div className="c25-meeting-chapter"><CommunityStoryCharts chapter={chapter} model={model} initialIndustry={industry} /></div>;
}

function CommunityReportOverview({ model, onStart, onFit, onFullReport }: { model: AudienceModel2025; onStart: () => void; onFit: () => void; onFullReport: () => void }) {
  const [chapter, setChapter] = useState<ChartChapter>('map');
  return <>
    <SponsorCommunityOpening model={model} onStart={onStart} onFit={onFit} onFullReport={onFullReport} />
    <div className="c25-explorer">
      <div className="c25-explorer__nav">
        <span className="c25-explorer__label">Explore the audience</span>
        <div role="group" aria-label="Audience charts">{chartChapters.map(item => <button type="button" key={item.id}
          aria-pressed={chapter === item.id} onClick={() => setChapter(item.id)}>{item.label}</button>)}</div>
      </div>
      <CommunityChapter chapter={chapter} model={model} />
    </div>
  </>;
}

function ReportContent({ slide, model, initialIndustry, continuous }: {
  slide: Exclude<Slide, 'fit' | 'recap' | 'archive' | 'social-media-reach'>;
  model: AudienceModel2025 | null;
  initialIndustry: string;
  continuous: boolean;
}) {
  const titleId = useId();
  const edition = PARTNER_PRESENTATION_2025;

  if (slide === 'audience') return <section className="p25-statistics p25-report p25-demographics" aria-labelledby={titleId}>
    <h2 id={titleId} tabIndex={-1}>Audience demographics.</h2>
    <p className="p25-lede">Explore the audience by age, gender and education.</p>
    {model && <>
      <div className="p25-demographics-grid">
        {demographics.map(item => <section key={item.id} id={continuous ? 'report-' + item.id : undefined}
          className={'p25-chart-card p25-demographics-' + item.id} aria-labelledby={titleId + item.id}>
          <h3 id={titleId + item.id} tabIndex={-1}>{item.label}</h3>
          <AudienceBreakdown model={model} dimension={item.id} />
        </section>)}
      </div>
      <div className="p25-demographics__education" id={continuous ? 'report-education' : undefined}>
        <EducationBreakdown model={model} continuous={continuous} />
      </div>
    </>}
  </section>;

  if (slide === 'geography') return <section className="p25-statistics p25-report" id={continuous ? 'report-location' : undefined} aria-labelledby={titleId}>
    <h2 id={titleId} tabIndex={-1}>Geographic reach.</h2>
    <p className="p25-lede">Explore attendance from Jordan and abroad.</p>
    {model && <PartnerGeography2025 model={model} />}
  </section>;
  if (slide === 'industry') return <IndustryBreakdown key={initialIndustry} model={model} initialIndustry={initialIndustry} continuous={continuous} />;
  if (slide === 'vip') return <DistinguishedGuests model={model} />;
  if (slide === 'verification') return <AudienceMethodology model={model} />;

  if (slide === 'reach') {
    return <section className="p25-split" aria-labelledby={titleId}>
      <div className="p25-copy">
        <p className="p25-eyebrow">TEDxAmman online</p>
        <h2 id={titleId} tabIndex={-1}>Digital reach.</h2>
        <p className="p25-lede">The talks, event films and behind-the-scenes moments let people revisit the event from outside the theatre.</p>
        <div className="p25-reach">
          {digitalMetrics.map(metric => <div key={metric.id} className="p25-metric">
            <h3>{metric.label}</h3>
            <ul>{metric.data.map(row => <li key={row.platform + row.period}><strong>{number.format(row.value)}</strong> {row.platform} · {row.period} <SourceLink source={row.source} /></li>)}</ul>
          </div>)}
        </div>
        <SourceLink source={edition.sources.archive} />
      </div>
      <FeaturePhoto src={stageLights} alt="Magenta stage lights above the band at the Roman Theatre" caption="Live performance · TEDxAmman 2025" />
    </section>;
  }

  return null;
}

export default function PartnerPresentation() {
  const { token } = useAdminAuth();
  const [model, setModel] = useState<AudienceModel2025 | null>(null);
  const [modelError, setModelError] = useState(false);
  const [modelAttempt, setModelAttempt] = useState(0);
  const [activeSection, setActiveSection] = useState<Slide>('recap');
  const [slideIndex, setSlideIndex] = useState(0);
  const [partnerName, setPartnerName] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [sector, setSector] = useState<PartnerSectorId>(PARTNER_SECTORS_2025[0].id);
  const [customSelection, setCustomSelection] = useState<CommunitySelection | null>(null);
  const [benchmarkInput, setBenchmarkInput] = useState('');
  const parsedBenchmark = Number(benchmarkInput);
  const benchmarkPercent = benchmarkInput.trim() && Number.isFinite(parsedBenchmark) && parsedBenchmark >= 0 && parsedBenchmark <= 100
    ? parsedBenchmark : undefined;
  const selection = model ? customSelection ?? suggestedSelection(model, sector) : null;
  const partnerSector = PARTNER_SECTORS_2025.find(entry => entry.id === sector) ?? PARTNER_SECTORS_2025[0];
  const [initialIndustry, setInitialIndustry] = useState('technology');
  const [presenting, setPresenting] = useState(false);
  const [exportReport, setExportReport] = useState<{ report: PartnerMeetingReport; initialFormat: 'full' | 'pdf' } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogBody = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const presentButton = useRef<HTMLButtonElement>(null);
  const fullscreenStartedHere = useRef(false);
  const currentSlide = meetingSlides[slideIndex];
  const [editingFit, setEditingFit] = useState(false);
  const meetingTrigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    adminFetch('/.netlify/functions/admin-audience-model', {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error('Audience data unavailable');
      const { model: loadedModel } = await response.json();
      if (loadedModel?.edition !== 2025 || !['illustrative', 'provider-confirmed'].includes(loadedModel.status) ||
        typeof loadedModel.preparedBy !== 'string' || typeof loadedModel.reportPeriod !== 'string' ||
        !Number.isSafeInteger(loadedModel.total) || loadedModel.total <= 0 ||
        !Array.isArray(loadedModel.primary) || !Array.isArray(loadedModel.industries) || !Array.isArray(loadedModel.verificationChecks)) {
        throw new Error('Invalid audience data');
      }
      if (!controller.signal.aborted) setModel(loadedModel);
    }).catch(() => {
      if (!controller.signal.aborted) setModelError(true);
    });
    return () => controller.abort();
  }, [token, modelAttempt]);

  useEffect(() => {
    const bar = toolbar.current;
    const scrollRoot = bar?.closest('main');
    if (!bar || !scrollRoot) return;
    const sections = [...slides].reverse().flatMap(({ id }) => {
      const element = document.getElementById('report-' + id);
      return element ? [{ id, element }] : [];
    });
    let frame = 0;
    const syncPosition = () => {
      frame = 0;
      const edge = bar.getBoundingClientRect().bottom + 28;
      const atBottom = scrollRoot.scrollTop > 0 && scrollRoot.scrollHeight - scrollRoot.scrollTop - scrollRoot.clientHeight <= 2;
      const visible = atBottom ? sections[0] : sections.find(entry => entry.element.getBoundingClientRect().top <= edge);
      setActiveSection(visible?.id ?? 'recap');
    };
    function scheduleSync() {
      if (!frame) frame = requestAnimationFrame(syncPosition);
    }
    const resize = new ResizeObserver(() => {
      bar.parentElement?.style.setProperty('--p25-toolbar-height', bar.offsetHeight + 'px');
      scheduleSync();
    });
    resize.observe(bar);
    scrollRoot.addEventListener('scroll', scheduleSync, { passive: true });
    bar.parentElement?.style.setProperty('--p25-toolbar-height', bar.offsetHeight + 'px');
    if (model && window.location.hash.startsWith('#report-')) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
    scheduleSync();
    return () => {
      resize.disconnect();
      scrollRoot.removeEventListener('scroll', scheduleSync);
      cancelAnimationFrame(frame);
    };
  }, [model]);

  useEffect(() => {
    const nav = toolbar.current?.querySelector('nav');
    const activeLink = nav?.querySelector('[aria-current]');
    if (!nav || !activeLink || nav.clientWidth >= nav.scrollWidth) return;
    const { left, right } = activeLink.getBoundingClientRect();
    const viewport = nav.getBoundingClientRect();
    if (left < viewport.left) nav.scrollLeft += left - viewport.left - 6;
    else if (right > viewport.right) nav.scrollLeft += right - viewport.right + 6;
  }, [activeSection]);

  useEffect(() => {
    if (!presenting && !exportReport) return;
    const handleAdminShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', handleAdminShortcut, true);
    return () => window.removeEventListener('keydown', handleAdminShortcut, true);
  }, [presenting, exportReport]);

  useEffect(() => {
    if (!presenting) return;
    const panel = dialog.current;
    if (!panel?.open) panel?.showModal();
    else dialogBody.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [presenting, slideIndex, editingFit]);

  function goToSlide(index: number) {
    setSlideIndex(Math.min(meetingSlides.length - 1, Math.max(0, index)));
    setEditingFit(false);
    dialogBody.current?.scrollTo({ top: 0 });
  }

  function openSlide(id: MeetingChapter) {
    goToSlide(meetingSlides.findIndex(item => item.id === id));
  }

  function startPresentation() {
    meetingTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : presentButton.current;
    openSlide('opening');
    setPresenting(true);
  }

  function jumpToSection(id: Slide | 'age' | 'gender' | 'education') {
    const section = document.getElementById('report-' + id);
    section?.scrollIntoView({ block: 'start' });
    section?.querySelector<HTMLElement>('h2, h3')?.focus({ preventScroll: true });
  }

  function openPartnerEvidence(audienceDimension: AudienceDimensionId, inPresentation: boolean) {
    const industry = industryForSector[sector];
    if (inPresentation) {
      if (industry) setInitialIndustry(industry);
      const target = sector === 'education' ? 'campus' : sector === 'b2b' ? 'reach' : industry ? 'industries'
        : audienceDimension === 'location' ? 'reach' : 'profile';
      return openSlide(target);
    }
    if (sector === 'education') return jumpToSection('education');
    if (sector === 'b2b') return jumpToSection('vip');
    if (industry) {
      setInitialIndustry(industry);
      return jumpToSection('industry');
    }
    if (audienceDimension === 'location') return jumpToSection('geography');
    const comparison = demographics.find(item => item.id === audienceDimension);
    jumpToSection(comparison?.id ?? 'audience');
  }

  function updateCommunity(next: CommunitySelection | null) {
    setCustomSelection(next);
    setBenchmarkInput('');
  }

  function openExport(initialFormat: 'full' | 'pdf') {
    if (!model || !selection) return;
    setExportReport({
      initialFormat,
      report: {
        model, selection, community: summarizeCommunity(model, selection), sector: partnerSector,
        partnerName: partnerName.trim(), targetAudience: targetAudience.trim(), benchmarkPercent,
      },
    });
  }

  function renderContent(section: Slide, continuous: boolean) {
    if (section === 'archive') return <DashboardArchive />;
    if (section === 'social-media-reach') return <SocialMediaReach />;
    if (section === 'recap') return model && <CommunityReportOverview model={model} onStart={startPresentation}
      onFit={() => jumpToSection('fit')} onFullReport={() => openExport('full')} />;
    if (section !== 'fit') return <ReportContent slide={section} model={model} initialIndustry={initialIndustry} continuous={continuous} />;
    if (!model || !selection) return null;
    const community = summarizeCommunity(model, selection);
    return <section className="p25-fit p25-statistics" aria-label="Sponsor audience fit">
      <header className="p25-fit-header">
        <div>
          <p className="p25-eyebrow">{partnerName.trim() || 'TEDxAmman 2025'}</p>
          <h2 tabIndex={-1}>Sponsor audience fit</h2>
          <p className="p25-lede">Choose a sector, then select the groups your organisation wants to reach.</p>
        </div>
        <label className="p25-sector-picker">Sponsor sector
          <select value={sector} onChange={event => {
            const nextSector = PARTNER_SECTORS_2025.find(entry => entry.id === event.target.value);
            if (nextSector) {
              setSector(nextSector.id);
              updateCommunity(null);
            }
          }}>
            {PARTNER_SECTORS_2025.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
          </select>
        </label>
      </header>

      {continuous && <details className="p25-meeting-details">
        <summary>Personalise meeting brief</summary>
        <div className="p25-setup">
          <label>Partner name <span>(optional)</span>
            <input value={partnerName} onChange={event => setPartnerName(event.target.value)} maxLength={80} placeholder="Organisation name" />
          </label>
          <label>Priority audience <span>(optional)</span>
            <input value={targetAudience} onChange={event => setTargetAudience(event.target.value)} maxLength={140} placeholder="e.g. University students entering the workforce" />
          </label>
        </div>
      </details>}
      {targetAudience.trim() && <p className="p25-priority"><strong>Meeting priority</strong> {targetAudience.trim()}</p>}

      <div className="p25-fit-charts">
        <PartnerCommunityFit model={model} selection={selection} onChange={updateCommunity} onReset={() => updateCommunity(null)} />
        <PartnerCommunityComparison audienceShare={community.share} hasGroups={community.rows.length > 0}
          value={benchmarkInput} sponsorPercent={benchmarkPercent} onChange={setBenchmarkInput} />
      </div>

      <div className="p25-fit-discussion">
        <div>
          <h3>What could we do together?</h3>
          <dl className="p25-fit-list">
            <div><dt>Audience relevance</dt><dd>{partnerSector.audience}</dd></div>
            <div><dt>Proposed offstage activity</dt><dd>{partnerSector.activation}</dd></div>
            <div><dt>How to measure it</dt><dd>{partnerSector.measurement}</dd></div>
          </dl>
        </div>
        <div>
          <PartnerAudienceHighlights model={model} sector={sector} />
          <button type="button" className="p25-button p25-button--quiet" onClick={() => openPartnerEvidence(partnerSector.dimensionId, !continuous)}>
            Explore the supporting data <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <details className="p25-inline-details">
        <summary>Planning opportunities by sector</summary>
        <dl className="p25-tech-focus">
          {model.partnerOpportunities.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.audienceEvidence}</dd><dd>{row.objective}</dd></div>)}
        </dl>
      </details>
    </section>;
  }
  function renderMeeting() {
    if (!model || !selection) return null;
    if (currentSlide.id === 'opening') return <SponsorCommunityOpening model={model} />;
    if (currentSlide.id === 'social-media-reach') return <SocialMediaReach />;
    if (currentSlide.id !== 'fit') return <CommunityChapter chapter={currentSlide.id} model={model} industry={initialIndustry} />;
    if (editingFit) return <>
      <button type="button" className="p25-button p25-button--quiet c25-back" onClick={() => { setEditingFit(false); dialogBody.current?.scrollTo({ top: 0 }); }}>Back to meeting brief</button>
      {renderContent('fit', false)}
    </>;
    const community = summarizeCommunity(model, selection);
    return <section className="c25-closing">
      <p className="c25-kicker">Sponsor fit <span>/</span> {partnerSector.label}</p>
      <h2 tabIndex={-1}>{partnerName.trim() ? 'Audience fit for ' + partnerName.trim() : 'Your priority community'}</h2>
      {targetAudience.trim() && <p className="c25-profile__lead">{targetAudience.trim()}</p>}
      <div className="c25-closing__grid">
        <div className="c25-closing__data">
          <strong>{number.format(community.count)}</strong><p>attendees in the selected groups · {new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 }).format(community.share)} of the room</p>
          <p className="c25-closing__groups">{community.rows.map(row => row.label).join(' · ') || 'Choose the groups your organisation wants to reach.'}</p>
          {benchmarkPercent !== undefined && <p>Sponsor-reported share · {benchmarkPercent}%</p>}
        </div>
        <div><h3>Proposed offstage activity</h3><p>{partnerSector.activation}</p>
          <h3>What to measure</h3><p>{partnerSector.measurement}</p></div>
      </div>
      <div className="c25-closing__actions">
        <button type="button" className="p25-button p25-button--primary" onClick={() => setEditingFit(true)}>Adjust sponsor fit</button>
        <button type="button" className="p25-button p25-button--quiet" onClick={() => openExport('pdf')}>Download meeting report</button>
      </div>
      <p className="c25-source">This selection counts each attendee once within the chosen view.</p>
      <details className="p25-inline-details">
        <summary>Audience data source</summary>
        <AudienceSourceNote reportPeriod={model.reportPeriod} />
      </details>
    </section>;
  }
  const dashboardSections = model ? slides : slides.slice(0, 1);

  return (
    <div className="p25">
      <div className="p25-dashboard-toolbar" ref={toolbar}>
        <div className="p25-dashboard-toolbar__row">
          <nav className="p25-nav" aria-label="Report sections">
            {dashboardSections.slice(0, mainSectionCount).map(item => <Link key={item.id} to={'#report-' + item.id}
              aria-current={item.id === activeSection ? 'location' : undefined}
              onClick={event => {
                if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) jumpToSection(item.id);
              }}>{item.label}</Link>)}
          </nav>
          <div className="p25-toolbar-actions">
            <button type="button" className="p25-button p25-button--quiet" disabled={!model} onClick={() => openExport('pdf')} aria-haspopup="dialog">
              <Download size={17} aria-hidden="true" /> Generate report
            </button>
            <button ref={presentButton} type="button" className="p25-button p25-button--primary" disabled={!model} onClick={startPresentation}>
              <Maximize2 size={18} aria-hidden="true" /> Present
            </button>
          </div>
        </div>
        {model?.reportingBasis === 'demonstration' && <div className="p25-model-notice">{audienceDemoNotice}</div>}
        {!model && <div className="p25-model-notice" role="status">
          {modelError ? <>
            <span>Couldn’t load the audience data.</span><button type="button" onClick={() => { setModelError(false); setModelAttempt(value => value + 1); }}>Retry</button>
          </> : 'Loading audience data…'}
        </div>}
      </div>

      <div className="p25-report-sections">
        {dashboardSections.map((item, index) => (
          <div className="p25-dashboard-section" id={'report-' + item.id} key={item.id}>
            {index === mainSectionCount && <nav className="p25-appendix-nav" aria-label="Report appendix">
              <span>Report appendix</span>
              {dashboardSections.slice(mainSectionCount).map(entry => (
                <Link key={entry.id} className="p25-source" to={'#report-' + entry.id}
                  onClick={event => {
                    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) jumpToSection(entry.id);
                  }}>{entry.label}<ArrowRight aria-hidden="true" size={15} /></Link>
              ))}
            </nav>}
            <div className="p25-stage">{renderContent(item.id, true)}</div>
          </div>
        ))}
      </div>

      <dialog ref={dialog} className="p25-dialog" aria-label="TEDxAmman 2025 partner presentation"
        onClose={() => {
          if (fullscreenStartedHere.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
          fullscreenStartedHere.current = false;
          setPresenting(false);
          meetingTrigger.current?.focus({ preventScroll: true });
        }}
        onKeyDown={event => {
          event.stopPropagation();
          if (!(event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
          if (event.target instanceof Element && event.target.closest('.p25-table-scroll, [role="region"], select, input, textarea, video')) return;
          event.preventDefault();
          goToSlide(slideIndex + (event.key === 'ArrowRight' ? 1 : -1));
        }}>
        {presenting && <div className="p25-dialog__layout">
          <header className="p25-dialog__header">
            <p>TED<span>x</span>Amman <small>{model?.reportingBasis === 'demonstration' ? '2025 · Demo data' : '2025'}</small></p>
            <div className="p25-toolbar-actions">
              <button type="button" className="p25-button p25-button--quiet p25-slides-export" onClick={() => openExport('pdf')} aria-haspopup="dialog" aria-label="Generate report" title="Generate report">
                <Download size={17} aria-hidden="true" /><span>Generate report</span>
              </button>
              {document.fullscreenEnabled && <button type="button" className="p25-button p25-button--quiet" onClick={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => {});
                } else {
                  void document.documentElement.requestFullscreen().then(() => { fullscreenStartedHere.current = true; }).catch(() => {});
                }
              }} aria-label="Toggle browser fullscreen" title="Toggle browser fullscreen">
                <Maximize2 size={18} aria-hidden="true" />
              </button>}
              <button type="button" className="p25-button p25-button--quiet" aria-label="Exit presentation" title="Exit presentation" autoFocus onClick={() => dialog.current?.close()}>
                <X size={18} aria-hidden="true" /><span className="p25-exit-label">Exit presentation</span>
              </button>
            </div>
          </header>
          <div ref={dialogBody} className="p25-dialog__body"><div className="p25-stage" key={currentSlide.id}>{renderMeeting()}</div></div>
          <footer className="p25-dialog__footer">
            <button type="button" className="p25-button p25-button--quiet" disabled={slideIndex === 0} onClick={() => goToSlide(slideIndex - 1)}>
              <ArrowLeft size={18} aria-hidden="true" /> Previous
            </button>
            <label className="c25-chapter-select"><span aria-live="polite">{slideIndex + 1} / {meetingSlides.length}</span>
              <select aria-label="Presentation chapter" value={currentSlide.id} onChange={event => {
                const next = meetingSlides.find(item => item.id === event.target.value);
                if (next) openSlide(next.id);
              }}>{meetingSlides.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
            <button type="button" className="p25-button p25-button--quiet" disabled={slideIndex === meetingSlides.length - 1} onClick={() => goToSlide(slideIndex + 1)}>
              Next <ArrowRight size={18} aria-hidden="true" />
            </button>
          </footer>
        </div>}
      </dialog>
      {exportReport && <PartnerReportDownload {...exportReport} onClose={() => setExportReport(null)} />}
      <PartnerReportPrint model={model} sector={sector} partnerName={partnerName.trim()} targetAudience={targetAudience.trim()} selection={selection} benchmarkPercent={benchmarkPercent} />
    </div>
  );
}
