import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, Download, FileText, LoaderCircle, Printer, Sheet, X } from 'lucide-react';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import type { PartnerMeetingReport } from './partnerMeetingReport';
import './PartnerReportDownload.css';

const formats = [
  { id: 'full', label: PARTNER_PRESENTATION_2025.reportTitle + ' · PDF', icon: BookOpen, description: 'Conference programme, archive photographs, social media reach and the complete audience breakdown.' },
  { id: 'pdf', label: 'Sponsor meeting brief · PDF', icon: FileText, description: 'Social media reach, charts and talking points for the audience groups you selected.' },
  { id: 'xlsx', label: 'Audience workbook · Excel', icon: Sheet, description: 'Editable audience tables, formulas and the selected sponsor groups.' },
] as const;
type Format = typeof formats[number]['id'];

const number = new Intl.NumberFormat('en');
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });

export default function PartnerReportDownload({ report, initialFormat, onClose }: { report: PartnerMeetingReport; initialFormat: Format; onClose: () => void }) {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const generating = useRef(false);
  const [format, setFormat] = useState<Format>(initialFormat);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fileUrl, setFileUrl] = useState('');
  const label = format === 'xlsx' ? 'Excel' : 'PDF';
  const focus = report.partnerName || report.sector.label;
  const suffix = focus.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80);
  const filename = format === 'full'
    ? PARTNER_PRESENTATION_2025.reportTitle + '.pdf'
    : ['TEDxAmman', report.model.edition, 'Audience-Report', suffix].filter(Boolean).join('-') + '.' + format;

  useEffect(() => {
    if (!panel.current?.open) panel.current?.showModal();
  }, []);

  useEffect(() => {
    if (!fileUrl) return;
    // Keep the object URL alive while the browser takes ownership of the download.
    return () => { window.setTimeout(() => URL.revokeObjectURL(fileUrl), 30_000); };
  }, [fileUrl]);

  async function download() {
    if (generating.current) return;
    generating.current = true;
    setBusy(true);
    setFailed(false);
    try {
      let blob: Blob;
      if (format === 'full') {
        blob = await (await import('./fullConferenceReport')).buildFullConferenceReport(report.model);
      } else if (format === 'pdf') {
        blob = await (await import('./partnerMeetingPdf')).buildPartnerPdf(report);
      } else {
        blob = await (await import('./partnerMeetingWorkbook')).buildPartnerWorkbook(report);
      }
      if (!panel.current?.open) return;
      const url = URL.createObjectURL(blob);
      setFileUrl(url);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      if (panel.current?.open) setFailed(true);
    } finally {
      generating.current = false;
      if (panel.current?.open) setBusy(false);
    }
  }

  return <dialog ref={panel} className="p25-export" aria-labelledby={id + '-title'} onClose={onClose}
    onKeyDown={event => event.stopPropagation()}>
    <div className="p25-export__header">
      <div>
        <p className="p25-eyebrow">TEDxAmman 2025 · Sponsor meetings</p>
        <h2 id={id + '-title'}>Generate report</h2>
      </div>
      <button className="p25-export__close" type="button" onClick={() => panel.current?.close()} aria-label="Close report options"><X size={20} aria-hidden="true" /></button>
    </div>
    <div className="p25-export__body">
      <div className="p25-export__snapshot">
        {format === 'full' ? <>
          <strong>{PARTNER_PRESENTATION_2025.location} · {PARTNER_PRESENTATION_2025.date}</strong>
          <p>{number.format(report.model.total)} attendees</p>
        </> : <>
          <strong>{focus}</strong>
          {report.partnerName && <span>{report.sector.label}</span>}
          <p>{report.community.rows.length ? <>{number.format(report.community.count)} selected attendees · {percent.format(report.community.share)} of the 2025 audience</> : 'Audience overview · No groups selected'}</p>
        </>}
      </div>
      <fieldset disabled={busy} className="p25-export__formats">
        <legend>Choose a report</legend>
        {formats.map(({ id: key, label: name, icon: Icon, description }) => <label key={key} className="p25-export__format">
          <input type="radio" name={id + '-format'} checked={format === key} aria-label={name} aria-describedby={id + '-' + key} value={key}
            onChange={() => { setFormat(key); setFileUrl(''); setFailed(false); }} />
          <span className="p25-export__choice">
            <Icon size={23} aria-hidden="true" />
            <span><strong>{name}</strong><small id={id + '-' + key}>{description}</small></span>
            <span className="p25-export__mark" aria-hidden="true"><Check size={12} /></span>
          </span>
        </label>)}
      </fieldset>
      <p className="p25-export__message" role="status">{busy ? 'Preparing your file…' : fileUrl ? 'Your file is ready to download.' : ''}</p>
      {failed && <p className="p25-export__error" role="alert">The report couldn’t be generated. Try the download again.</p>}
    </div>
    <footer className="p25-export__footer">
      {format !== 'full' && <button type="button" className="p25-export__print" disabled={busy} onClick={() => {
        panel.current?.close();
        window.requestAnimationFrame(() => window.print());
      }}><Printer size={16} aria-hidden="true" /> Print summary</button>}
      {fileUrl
        ? <a href={fileUrl} download={filename} className="p25-button p25-button--primary"><Download size={17} aria-hidden="true" /> Download {label} again</a>
        : <button type="button" disabled={busy} className="p25-button p25-button--primary" onClick={download}>
          {busy ? <LoaderCircle size={17} className="p25-export__spinner" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
          Download {label}
        </button>}
    </footer>
  </dialog>;
}
