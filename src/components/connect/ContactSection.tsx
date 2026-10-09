import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FiMail } from 'react-icons/fi';
import { useSiteSettings, getConferenceYear } from '../../context/SiteSettingsContext';
import { fetchNetlifyFunction } from '../../utils/api';

type Status = 'idle' | 'submitting' | 'success' | 'error';
export default function ContactSection() {
  const { settings } = useSiteSettings();
  const [contactStatus, setContactStatus] = useState<Status>('idle');
  const [waitStatus, setWaitStatus] = useState<Status>('idle');
  const contactPending = useRef(false);
  const waitPending = useRef(false);
  const email = settings.contactEmail || 'contact@tedxamman.org';
  const socials = [['Instagram', settings.socialInstagram], ['YouTube', settings.socialYoutube], ['LinkedIn', settings.socialLinkedin], ['Facebook', settings.socialFacebook], ['X', settings.socialX]].filter(([,url]) => !!url);
  const submitContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (contactPending.current) return;
    contactPending.current = true;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setContactStatus('submitting');
    try {
      const response = await fetchNetlifyFunction('contact-message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({name: String(fields.get('name') || '').trim(), email: String(fields.get('email') || '').trim(), subject: fields.get('subject'), message: String(fields.get('message') || '').trim()}) });
      if (!response.ok) throw new Error('Contact submission failed');
      setContactStatus('success');
      form.reset();
    } catch { setContactStatus('error'); }
    finally { contactPending.current = false; }
  };
  const submitWaitlist = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (waitPending.current) return;
    waitPending.current = true;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setWaitStatus('submitting');
    try {
      const response = await fetchNetlifyFunction('newsletter-subscribe', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:String(fields.get('email') || '').trim()})});
      if (!response.ok) throw new Error('Signup failed');
      setWaitStatus('success');
      form.reset();
    } catch { setWaitStatus('error'); }
    finally { waitPending.current = false; }
  };
  return <>
    <section id="contact" className="connect-section connect-contact"><div className="connect-shell connect-contact-layout">
      <div className="connect-contact-intro"><p className="connect-eyebrow">The conversation continues</p><h2>Let’s talk.<br /><span>Ideas start here.</span></h2><p className="connect-prose">For a question, a partnership or your next big idea. Reach the people behind TEDxAmman.</p>
        <a href={`mailto:${email}`} className="connect-email"><FiMail aria-hidden="true" /><span>{email}</span></a>
        <div className="connect-contact-options"><a href="mailto:sponsorship@tedxamman.org"><span>Partnership enquiries</span><strong>sponsorship@tedxamman.org</strong></a>{settings.socialWhatsapp && <a href={settings.socialWhatsapp} target="_blank" rel="noopener noreferrer"><span>Prefer a conversation?</span><strong>Message us on WhatsApp</strong></a>}<a href="#ai-section"><span>A quick question?</span><strong>Ask Nashmi on this page</strong></a></div>
        <div className="connect-socials" aria-label="Follow TEDxAmman">{socials.map(([name,url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>
      </div>
      <div className="connect-form-panel"><p className="connect-form-kicker">Direct to the team</p><h3>Send a message</h3><form name="contact" onSubmit={submitContact} aria-busy={contactStatus === 'submitting'}>
        <fieldset disabled={contactStatus === 'submitting'}><legend className="sr-only">Your message to TEDxAmman</legend>
          <div className="connect-form-row"><label htmlFor="contact-name">Your name<input id="contact-name" name="name" autoComplete="name" maxLength={100} required placeholder="Full name" /></label><label htmlFor="contact-email-field">Email address<input id="contact-email-field" name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com" /></label></div>
          <label htmlFor="contact-subject">What’s on your mind?<select id="contact-subject" name="subject" defaultValue="General enquiry"><option>General enquiry</option><option>Tickets & attendance</option><option>Accessibility & assistance</option><option>Partnerships & sponsorship</option><option>Speakers & ideas</option><option>Media enquiry</option><option>Joining the team</option></select></label>
          <label htmlFor="contact-message">Your message<textarea id="contact-message" name="message" rows={4} maxLength={5000} required placeholder="Tell us a little more…" /></label>
          <p className="connect-privacy">We use your details to respond to your enquiry. <Link to="/legal">Privacy information</Link></p>
          <button type="submit" className="connect-button">{contactStatus === 'submitting' ? 'Sending…' : 'Send message'}</button>
        </fieldset>
        <div aria-live="polite" aria-atomic="true">{contactStatus === 'success' && <p className="connect-feedback is-success">Thank you. Your message has been received by the team.</p>}{contactStatus === 'error' && <p className="connect-feedback is-error">We couldn’t send your message. Your text is still here; try again or <a href={`mailto:${email}`}>email our team</a>.</p>}</div>
      </form></div>
    </div></section>
    <section id="waitlist" className="connect-section connect-updates"><div className="connect-shell connect-updates-layout"><div><p className="connect-eyebrow">Stay in the loop</p><h2>The next chapter.<br /><span>In your inbox.</span></h2><p className="connect-prose">Speaker announcements, ticket updates and news from TEDxAmman {getConferenceYear(settings)}.</p></div><div>
      {waitStatus === 'success' ? <p className="connect-feedback is-success" role="status">You’re on the list. Thank you for being part of what comes next.</p> : <form onSubmit={submitWaitlist} aria-busy={waitStatus === 'submitting'}><label htmlFor="waitlist-email">Your email address</label><div className="connect-signup"><input id="waitlist-email" name="email" type="email" autoComplete="email" maxLength={254} required placeholder="you@example.com" disabled={waitStatus === 'submitting'} /><button type="submit" className="connect-button" disabled={waitStatus === 'submitting'}>{waitStatus === 'submitting' ? 'Joining…' : 'Keep me updated'}</button></div></form>}
      <div aria-live="polite">{waitStatus === 'error' && <p className="connect-feedback is-error">We couldn’t add you just yet. Try again or <a href={`mailto:${email}`}>contact us</a>.</p>}</div><p className="connect-privacy">Conference updates only. Unsubscribe anytime. Joining does not reserve a ticket. <Link to="/legal">Privacy information</Link></p>
    </div></div></section>
  </>;
}
