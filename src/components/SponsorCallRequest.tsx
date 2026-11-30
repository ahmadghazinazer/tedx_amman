import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, Loader2, X } from 'lucide-react';
import { FormPrivacyLink } from './FormPrivacyLink';
import { fetchNetlifyFunction } from '../utils/api';
import './SponsorCallRequest.css';

type SponsorCallRequestProps = {
  label?: string;
  className?: string;
  partnershipCategory?: string;
};

export default function SponsorCallRequest({
  label = 'Request a call',
  className = 'ted-action px-8 py-3.5 font-semibold inline-flex items-center gap-2',
  partnershipCategory,
}: SponsorCallRequestProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const requestKey = useRef('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  const close = () => {
    if (pending.current) return;
    dialog.current?.close();
  };
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true; setSending(true); setError('');
    const form = new FormData(event.currentTarget);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetchNetlifyFunction('sponsor-call-request', { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(form), requestKey: requestKey.current }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to submit your request. Please try again.');
      setEmail(String(form.get('email') || ''));
      setSuccess(true);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Connection interrupted. Please try again; your request will not be duplicated.'); }
    finally { window.clearTimeout(timeout); pending.current = false; setSending(false); }
  };
  return <>
    <button ref={trigger} type="button" className={className} aria-label={partnershipCategory ? `${label} for ${partnershipCategory}` : undefined} aria-haspopup="dialog" onClick={() => {
      requestKey.current = crypto.randomUUID(); setSuccess(false); setError(''); setOpen(true); dialog.current?.showModal();
    }}><span className="ted-action-label">{label}</span><ArrowUpRight size={18} aria-hidden="true" /></button>
    <dialog ref={dialog} className="sponsor-call-dialog" aria-labelledby={titleId} onCancel={event => { if (pending.current) event.preventDefault(); }} onClose={() => { setOpen(false); trigger.current?.focus(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
      {open && <div className="sponsor-call-content">
        <button type="button" aria-label="Close call request" className="sponsor-call-close" disabled={sending} onClick={close}><X size={20} /></button>
        <p className="sponsor-call-eyebrow">TEDxAmman / {partnershipCategory || 'Partnerships'}</p>
        {success ? <div className="sponsor-call-success" role="status">
          <span className="sponsor-call-check"><Check size={28} /></span>
          <h2 id={titleId}>The conversation <span>starts here.</span></h2>
          <p>Your request is with our team. A confirmation email is on its way to <strong>{email}</strong>.</p>
          <p>We’ll get in touch to arrange a call. If the email doesn’t arrive, check your spam folder or contact <a href="mailto:sponsorship@tedxamman.org">sponsorship@tedxamman.org</a>.</p>
          <button className="ted-action px-7 py-3" type="button" onClick={close}><span className="ted-action-label">Back to partnerships</span><ArrowUpRight size={17} /></button>
        </div> : <>
          <h2 id={titleId}>Let’s talk <span>possibilities.</span></h2>
          <p className="sponsor-call-intro">{partnershipCategory ? `Share your interest in the ${partnershipCategory} category for TEDxAmman 2027. Our partnerships team will review your enquiry and contact you to discuss the next steps.` : 'Tell us a little about your organization. Our partnerships team will contact you to arrange a call.'}</p>
          <form onSubmit={submit} className="sponsor-call-form" aria-busy={sending}>
            <fieldset disabled={sending}>
              <div className="sponsor-call-fields">
                <label>Your name<input name="name" autoComplete="name" placeholder="Full name" required maxLength={120} autoFocus /></label>
                <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="Include country code" required maxLength={40} minLength={7} /></label>
                <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required maxLength={254} /></label>
                <label>Company name<input name="company" autoComplete="organization" placeholder="Your organization" required maxLength={160} /></label>
                <label className="sponsor-call-wide">Your position<input name="position" autoComplete="organization-title" placeholder="Your role at the company" required maxLength={120} /></label>
                <label className="sponsor-call-wide">What would you like to explore?<textarea name="message" placeholder="Share your interests or ideas for a partnership…" defaultValue={partnershipCategory ? `I’m interested in the ${partnershipCategory} category for TEDxAmman 2027.\n\n` : undefined} rows={3} required maxLength={1500} /></label>
              </div>
              <label className="sponsor-call-trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <p className="sponsor-call-note">We’ll use these details to respond to your request and send you a confirmation. <FormPrivacyLink />.</p>
              {error && <p className="sponsor-call-error" role="alert">{error}</p>}
              <button type="submit" className="ted-action sponsor-call-submit px-7 py-3.5"><span className="ted-action-label">{sending ? 'Sending your request…' : partnershipCategory ? 'Send enquiry' : 'Request a call'}</span>{sending ? <Loader2 size={18} className="animate-spin" /> : <ArrowUpRight size={18} />}</button>
            </fieldset>
          </form>
        </>}
      </div>}
    </dialog>
  </>;
}
