import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FormPrivacyLink } from '../components/FormPrivacyLink';
import heroImage from '../assets/nomination_hero-optimized.webp';
import './SpeakerNomination.css';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

const categoriesList = [
  "Adventure/Exploration",
  "Food/Agriculture",
  "Science/Medicine",
  "Architecture",
  "Law/Human Rights",
  "Social Sciences",
  "Art/Design/Literature",
  "Media/Entertainment",
  "Sports",
  "Business/Economics",
  "Music",
  "Technology",
  "Education",
  "Religion/Spirituality",
  "Other",
  "Environment"
];

const countriesList = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo (Congo-Brazzaville)", "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czechia (Czech Republic)", "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Italy", "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar (formerly Burma)", "Namibia", "Nauru", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway", "Oman", "Pakistan", "Palau", "Palestine State", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Qatar", "Romania", "Russia", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States of America", "Uruguay", "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"
];

type NominationFieldProps = {
  name: string;
  label: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
  hint?: string;
  rows?: number;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  autoComplete?: string;
};

function NominationField({ name, label, required = false, type = 'text', placeholder, hint, rows, value, onChange, autoComplete }: NominationFieldProps) {
  return <div className="nomination-field">
    <label htmlFor={name}>{label}{required ? <span aria-hidden="true"> *</span> : <small>Optional</small>}</label>
    {hint && <p id={`${name}-hint`}>{hint}</p>}
    {rows ? <textarea id={name} name={name} required={required} rows={rows} placeholder={placeholder} aria-describedby={hint ? `${name}-hint` : undefined} />
      : <input id={name} name={name} required={required} type={type} placeholder={placeholder} value={value} onChange={onChange} autoComplete={autoComplete} aria-describedby={hint ? `${name}-hint` : undefined} />}
  </div>;
}

function PanelHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return <header className="nomination-panel-heading"><span>{number}</span><div><h2>{title}</h2><p>{description}</p></div></header>;
}

export default function SpeakerNomination() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const reduceMotion = useReducedMotion();
  const resultRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLFieldSetElement>(null);
  const [categoryError, setCategoryError] = useState('');


  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submissionReference, setSubmissionReference] = useState('');
  const [submissionError, setSubmissionError] = useState('');

  // State for form data needed for self-nomination syncing
  const [formData, setFormData] = useState({
    nominatorFirstName: '',
    nominatorLastName: '',
    nominatorEmail: '',
    nominatorPhone: '',
    isSelfNomination: false,
    nomineeFirstName: '',
    nomineeLastName: '',
    nomineeEmail: '',
    nomineePhone: '',
  });

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;

    if (type === 'checkbox' && name === 'isSelfNomination') {
      setFormData(prev => ({
        ...prev,
        [name]: checked,
        // If checked, sync nominee fields with nominator fields
        ...(checked ? {
          nomineeFirstName: prev.nominatorFirstName,
          nomineeLastName: prev.nominatorLastName,
          nomineeEmail: prev.nominatorEmail,
          nomineePhone: prev.nominatorPhone,
        } : {})
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
        // Keep synced if self-nomination is on and nominator fields change
        ...(prev.isSelfNomination && name.startsWith('nominator') ? {
          [name.replace('nominator', 'nominee')]: value
        } : {})
      }));
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    setSelectedCategories(previous => checked
      ? previous.length < 3 ? [...previous, value] : previous
      : previous.filter(category => category !== value));
    setCategoryError('');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus('submitting');
    setSubmissionError('');

    const myForm = event.currentTarget;
    const submissionData = new FormData(myForm);

    // Check if categories are missing
    if (selectedCategories.length === 0) {
      setCategoryError('Select at least one category for the talk idea.');
      categoryRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      categoryRef.current?.focus();
      setFormStatus('idle');
      return;
    }

    const payload = Object.fromEntries(submissionData.entries()) as Record<string, unknown>;
    payload.categories = selectedCategories;
    payload.isSelfNomination = formData.isSelfNomination;
    payload.consent = submissionData.get('consent') === 'on';
    payload.botField = submissionData.get('bot-field') || '';

    try {
      const response = await fetch('/.netlify/functions/speaker-nomination', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to submit your nomination.');
      setSubmissionReference(result.reference || '');
      setFormStatus('success');
      myForm.reset();
      setFormData({
        nominatorFirstName: '', nominatorLastName: '', nominatorEmail: '', nominatorPhone: '',
        isSelfNomination: false, nomineeFirstName: '', nomineeLastName: '', nomineeEmail: '', nomineePhone: ''
      });
      setSelectedCategories([]);
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        resultRef.current?.focus();
      });
    } catch (error) {
      console.error('Form submission error:', error);
      setSubmissionError(error instanceof Error ? error.message : 'Unable to submit your nomination.');
      setFormStatus('error');
      requestAnimationFrame(() => resultRef.current?.focus());
    }
  };

  return <>
    <SEO title={`Nominate a Speaker - TEDxAmman ${conferenceYear}`} description={`Nominate an inspiring speaker for TEDxAmman ${conferenceYear}. Help us discover voices and ideas that deserve to be heard.`} />
    <div className="nomination-page">
      <section className="nomination-hero" aria-labelledby="nomination-title">
        <div className="nomination-hero-image"><img src={heroImage} alt="A speaker on the TEDxAmman stage at the Roman Theatre" fetchPriority="high" /></div>
        <div className="nomination-hero-glow" aria-hidden="true" />
        <motion.div className="nomination-shell nomination-hero-content" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
          <p className="nomination-eyebrow">TEDxAmman {conferenceYear} / Speaker nominations</p>
          <h1 id="nomination-title">A voice.<br />An idea.<br /><span>A possibility.</span></h1>
          <p className="nomination-hero-copy">Know someone with an idea worth sharing?<br />Help us discover the voices that take us beyond why.</p>
          <div className="nomination-hero-actions">
            <a className="nomination-primary" href="#nomination-form">{settings.statusSpeakerNominations === 'CLOSED' ? 'Nomination updates' : 'Nominate a speaker'}</a>
            <Link className="nomination-text-link" to="/theme">Explore Beyond Why</Link>
          </div>
          <div className="nomination-hero-note"><span>Original ideas</span><span>New perspectives</span><span>Meaningful impact</span></div>
        </motion.div>
        <p className="nomination-photo-credit">The TEDxAmman stage / 2025 edition</p>
      </section>

      <section id="nomination-form" className="nomination-shell nomination-workspace" aria-label="Speaker nomination form">
        <aside className="nomination-guide">
          <p className="nomination-eyebrow">Ideas start with people</p>
          <h2>Help an idea<br /><span>find its stage.</span></h2>
          <p>Nominate yourself or someone whose experience brings a fresh perspective.</p>
          {settings.statusSpeakerNominations !== 'CLOSED' && formStatus !== 'success' && <nav aria-label="Nomination sections">
            <a href="#about-you"><span>01</span>Your details</a>
            <a href="#about-nominee"><span>02</span>The speaker</a>
            <a href="#talk-idea"><span>03</span>The idea</a>
          </nav>}
          <div className="nomination-guide-note"><h3>Before you begin</h3><p>Have the speaker’s contact details, a short biography and the core talk idea ready. Supporting links are optional.</p><a href="https://www.ted.com/about/conferences/speaking-at-tedx" target="_blank" rel="noopener noreferrer">Read the TEDx speaking guidelines</a></div>
          <Link className="nomination-text-link" to="/about#ai-section">Have a question? Ask Nashmi</Link>
        </aside>

        <div className="nomination-form-column">
          {settings.statusSpeakerNominations === 'CLOSED' ? <div className="nomination-result"><p className="nomination-eyebrow">Thank you for your interest</p><h2>Nominations are closed.</h2><p>We are no longer accepting speaker nominations for TEDxAmman {conferenceYear}. Thank you to everyone who submitted ideas.</p><Link className="nomination-primary" to="/speakers">Explore our speakers</Link></div>
          : formStatus === 'success' ? <div className="nomination-result" ref={resultRef} tabIndex={-1} role="status"><span className="nomination-result-mark" aria-hidden="true">✓</span><p className="nomination-eyebrow">An idea, one step closer</p><h2>Nomination received.</h2><p>Thank you for helping us discover voices for TEDxAmman {conferenceYear}. Your nomination is stored in our curation system, and a confirmation email has been requested.</p>{submissionReference && <div className="nomination-reference"><small>Your nomination reference</small><strong>{submissionReference}</strong><p>Keep this for future correspondence.</p></div>}<div className="nomination-result-actions"><button type="button" className="nomination-primary" onClick={() => setFormStatus('idle')}>Nominate another speaker</button><Link className="nomination-text-link" to="/">Back to home</Link></div></div>
          : <>
            {formStatus === 'error' && <div className="nomination-error" ref={resultRef} role="alert" tabIndex={-1}><h2>We couldn’t submit your nomination.</h2><p>{submissionError} Your details are still below. Please try again or contact <a href={`mailto:${settings.contactEmail || 'contact@tedxamman.org'}`}>{settings.contactEmail || 'contact@tedxamman.org'}</a>.</p></div>}
            <p className="nomination-required-note">Fields marked <span>*</span> are required.</p>
            <form onSubmit={handleSubmit} className="nomination-form" aria-busy={formStatus === 'submitting'}>
              <p hidden><label>Don’t fill this out if you’re human: <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
              <section id="about-you" className="nomination-panel">
                <PanelHeading number="01" title="Your details" description="Tell us who is making this nomination." />
                <div className="nomination-field-grid">
                  <NominationField name="nominatorFirstName" label="First name" required value={formData.nominatorFirstName} onChange={handleInputChange} autoComplete="given-name" placeholder="First name" />
                  <NominationField name="nominatorLastName" label="Last name" required value={formData.nominatorLastName} onChange={handleInputChange} autoComplete="family-name" placeholder="Last name" />
                  <NominationField name="nominatorEmail" label="Email address" type="email" required value={formData.nominatorEmail} onChange={handleInputChange} autoComplete="email" placeholder="you@example.com" />
                  <NominationField name="nominatorPhone" label="Telephone" type="tel" required value={formData.nominatorPhone} onChange={handleInputChange} autoComplete="tel" placeholder="Include your country code" />
                </div>
              </section>
              <section id="about-nominee" className="nomination-panel">
                <PanelHeading number="02" title="The speaker" description="Introduce the person behind the idea." />
                <label className="nomination-self"><input type="checkbox" name="isSelfNomination" checked={formData.isSelfNomination} onChange={handleInputChange} /><span><strong>I am nominating myself</strong><small>Use my contact details for this nomination.</small></span></label>
                {formData.isSelfNomination ? <div className="nomination-self-notice" role="status">Your details above will be used for the speaker.<input type="hidden" name="nomineeFirstName" value={formData.nominatorFirstName} /><input type="hidden" name="nomineeLastName" value={formData.nominatorLastName} /><input type="hidden" name="nomineeEmail" value={formData.nominatorEmail} /><input type="hidden" name="nomineePhone" value={formData.nominatorPhone} /></div>
                  : <div className="nomination-field-grid">
                    <NominationField name="nomineeFirstName" label="Speaker’s first name" required value={formData.nomineeFirstName} onChange={handleInputChange} placeholder="First name" />
                    <NominationField name="nomineeLastName" label="Speaker’s last name" required value={formData.nomineeLastName} onChange={handleInputChange} placeholder="Last name" />
                    <NominationField name="nomineeEmail" label="Speaker’s email" type="email" required value={formData.nomineeEmail} onChange={handleInputChange} placeholder="speaker@example.com" />
                    <NominationField name="nomineePhone" label="Speaker’s telephone" type="tel" required value={formData.nomineePhone} onChange={handleInputChange} placeholder="Include the country code" />
                  </div>}
                <div className="nomination-field-grid nomination-location-fields">
                  <NominationField name="nomineeCity" label="City" required placeholder="Amman" />
                  <div className="nomination-field"><label htmlFor="nomineeCountry">Country <span aria-hidden="true">*</span></label><select id="nomineeCountry" name="nomineeCountry" required defaultValue=""><option value="" disabled>Select a country</option>{countriesList.map(country => <option key={country} value={country}>{country}</option>)}</select></div>
                </div>
                <fieldset className="nomination-gender"><legend>Gender <span aria-hidden="true">*</span></legend><div>{['Male', 'Female', 'Other'].map(gender => <label key={gender}><input type="radio" name="gender" value={gender} required /><span>{gender}</span></label>)}</div></fieldset>
                <NominationField name="nomineeBio" label="Biography & connection to the topic" required rows={4} hint="A short biography and the experience that connects this person to their talk." placeholder="What gives this speaker a distinctive perspective?" />
              </section>
              <section id="talk-idea" className="nomination-panel">
                <PanelHeading number="03" title="The idea worth sharing" description="The idea is the heart of every nomination." />
                <NominationField name="uniqueIdea" label="The unique idea" required rows={4} hint="Describe the core idea in a few sentences. What makes it new, and why does it matter?" placeholder="Share the idea, rather than only the topic." />
                <NominationField name="keyTakeaway" label="The key takeaway" required rows={3} hint="In one sentence, what should the audience know or feel after this talk?" placeholder="What will stay with people?" />
                <fieldset className="nomination-categories" ref={categoryRef} tabIndex={-1} aria-describedby={categoryError ? 'category-help category-error' : 'category-help'}>
                  <legend>Talk categories <span aria-hidden="true">*</span></legend><div className="nomination-category-help"><p id="category-help">Select one to three categories.</p><span role="status" aria-live="polite">{selectedCategories.length} / 3 selected</span></div>
                  {categoryError && <p id="category-error" className="nomination-category-error" role="alert">{categoryError}</p>}
                  <div className="nomination-category-grid">{categoriesList.map(category => <label key={category} className={selectedCategories.includes(category) ? 'is-selected' : ''}><input type="checkbox" name="categories[]" value={category} onChange={handleCategoryChange} checked={selectedCategories.includes(category)} disabled={selectedCategories.length === 3 && !selectedCategories.includes(category)} /><span>{category}</span></label>)}</div>
                </fieldset>
                <div className="nomination-resources"><h3>More of their story <span>Optional</span></h3><p>Links help our team get to know the speaker and their work.</p>
                  <NominationField name="previousSpeaking" label="Previous speaking experience" hint="Where have they spoken publicly before?" />
                  <NominationField name="videoLinks" label="Video or audio links" rows={3} placeholder="YouTube, Vimeo, podcasts… one link per line" />
                  <NominationField name="articleLinks" label="Articles & published work" rows={3} placeholder="Articles or webpages… one link per line" />
                  <NominationField name="cvLink" label="Profile or CV link" type="url" placeholder="https://" hint="A LinkedIn profile, personal website or online CV." />
                </div>
              </section>
              <section className="nomination-privacy" aria-labelledby="nomination-privacy-title"><h2 id="nomination-privacy-title">A final note on privacy</h2><p>Before submitting, please review how TED / TEDx processes the information you provide:</p><ul><li>We will evaluate your nomination and share this information with staff members and third parties selected to review speaker nominations.</li><li>There is no deadline for nominating a speaker. Submitted nominations stay in our database for consideration at future conferences.</li><li>Your information will be processed in accordance with TED’s privacy policy.</li></ul><label><input type="checkbox" name="consent" required /><span>I consent and agree to TED / TEDx processing my information as described above. <span aria-hidden="true">*</span></span></label><FormPrivacyLink label="Read our privacy information" /></section>
              <div className="nomination-submit"><p>A nomination is a suggestion, not a confirmed invitation to speak.</p><button type="submit" className="nomination-primary" disabled={formStatus === 'submitting'}>{formStatus === 'submitting' ? 'Submitting…' : 'Submit nomination'}</button></div>
            </form>
          </>}
        </div>
      </section>
    </div>
  </>;
}
