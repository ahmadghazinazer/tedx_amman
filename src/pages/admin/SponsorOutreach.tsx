import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Send, AlertCircle, CheckCircle2, Eye, EyeOff, TestTube2, Building2, Users, Plus, X, ToggleLeft, ToggleRight, SlidersHorizontal } from 'lucide-react';
import { Navigate } from 'react-router-dom';

const INDUSTRIES = [
  'Banking & Finance',
  'Technology',
  'Telecommunications',
  'Energy',
  'Real Estate',
  'Healthcare',
  'Education',
  'Automotive',
  'Retail & FMCG',
  'Media & Entertainment',
  'Government & Public Sector',
  'Non-Profit / NGO',
  'Other',
];

interface SponsorPreview {
  subject: string;
  to: string;
  cc?: string;
  bcc?: string;
  html: string;
}

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';

export default function SponsorOutreach() {
  const { token, user } = useAdminAuth();
  const [sponsorName, setSponsorName] = useState('');
  const [industry, setIndustry] = useState('');
  const [recipientNames, setRecipientNames] = useState('');
  const [recipientEmails, setRecipientEmails] = useState<string[]>(['']);
  const [subjectOverride, setSubjectOverride] = useState('');
  const [emailTone, setEmailTone] = useState<'formal' | 'warm' | 'concise'>('warm');
  const [customOpening, setCustomOpening] = useState('');
  const [partnershipFocus, setPartnershipFocus] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Explore TEDxAmman');
  const [ctaUrl, setCtaUrl] = useState('https://tedxamman.org');
  const [includeDudin, setIncludeDudin] = useState(false);
  const [manualCcEmail, setManualCcEmail] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<SponsorPreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const addRecipient = () => {
    if (recipientEmails.length < 10) setRecipientEmails([...recipientEmails, '']);
  };
  const removeRecipient = (index: number) => {
    if (recipientEmails.length === 1) return;
    setRecipientEmails(recipientEmails.filter((_, i) => i !== index));
  };
  const updateRecipient = (index: number, value: string) => {
    const updated = [...recipientEmails];
    updated[index] = value;
    setRecipientEmails(updated);
  };

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const validEmails = recipientEmails.map(email => email.trim().toLowerCase()).filter(email => emailPattern.test(email));
  const normalizedManualCc = manualCcEmail.trim().toLowerCase();
  const manualCcIsValid = !normalizedManualCc || emailPattern.test(normalizedManualCc);

  const composerPayload = {
    sponsorName: sponsorName.trim(),
    industry,
    recipientNames: recipientNames.trim(),
    recipientEmails: validEmails,
    includeDudin,
    manualCcEmail: normalizedManualCc || undefined,
    subjectOverride: subjectOverride.trim() || undefined,
    emailTone,
    customOpening: customOpening.trim() || undefined,
    partnershipFocus: partnershipFocus.trim() || undefined,
    nextStep: nextStep.trim() || undefined,
    ctaLabel: ctaLabel.trim() || undefined,
    ctaUrl: ctaUrl.trim() || undefined,
  };

  useEffect(() => {
    if (!showPreview || !sponsorName.trim() || !manualCcIsValid) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoadingPreview(true);
      try {
        const response = await adminFetch('/.netlify/functions/sponsor-outreach', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...composerPayload, preview: true }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to refresh preview');
        setPreviewData(data);
      } catch (err: unknown) {
        if (!controller.signal.aborted) setStatus({ type: 'error', text: getErrorMessage(err) });
      } finally {
        if (!controller.signal.aborted) setIsLoadingPreview(false);
      }
    }, 550);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  // Every editable composer field intentionally refreshes the authenticated preview.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPreview, sponsorName, industry, recipientNames, recipientEmails, includeDudin, manualCcEmail, subjectOverride, emailTone, customOpening, partnershipFocus, nextStep, ctaLabel, ctaUrl, token]);

  if (!user || !['Super Admin', 'Communications Lead'].includes(user.role)) {
    return <Navigate to="/admin" replace />;
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sponsorName.trim()) {
      setStatus({ type: 'error', text: 'Sponsor name is required.' });
      return;
    }
    if (validEmails.length === 0) {
      setStatus({ type: 'error', text: 'At least one valid recipient email is required.' });
      return;
    }
    if (!manualCcIsValid) {
      setStatus({ type: 'error', text: 'Enter a valid additional CC email address.' });
      return;
    }

    const confirmMsg = `You are about to send the TEDxAmman partnership email to ${sponsorName} (${validEmails.join(', ')}). This will CC the full team. Proceed?`;
    if (!window.confirm(confirmMsg)) return;

    setIsLoading(true);
    setStatus(null);

    try {
      const response = await adminFetch('/.netlify/functions/sponsor-outreach', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(composerPayload),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send email');

      setStatus({ type: 'success', text: `Partnership email sent successfully to ${sponsorName}!` });
      setSponsorName('');
      setIndustry('');
      setRecipientNames('');
      setRecipientEmails(['']);
      setSubjectOverride('');
      setCustomOpening('');
      setPartnershipFocus('');
      setNextStep('');
      setIncludeDudin(false);
      setManualCcEmail('');
    } catch (err: unknown) {
      setStatus({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendTest = async () => {
    if (!sponsorName.trim()) {
      setStatus({ type: 'error', text: 'Sponsor name is required for test send.' });
      return;
    }
    const target = testEmail.trim().toLowerCase();
    if (!emailPattern.test(target)) {
      setStatus({ type: 'error', text: 'Enter a valid test email address.' });
      return;
    }

    setIsSendingTest(true);
    setStatus(null);

    try {
      const response = await adminFetch('/.netlify/functions/sponsor-outreach', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...composerPayload,
          recipientEmails: [],
          includeDudin: false,
          manualCcEmail: undefined,
          testMode: true,
          testEmail: target,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send test');

      setStatus({ type: 'success', text: `Test email sent to ${target}` });
    } catch (err: unknown) {
      setStatus({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleLoadPreview = async () => {
    if (!sponsorName.trim()) {
      setStatus({ type: 'error', text: 'Sponsor name is required for preview.' });
      return;
    }
    if (!manualCcIsValid) {
      setStatus({ type: 'error', text: 'Enter a valid additional CC email address.' });
      return;
    }

    setShowPreview(true);
    setStatus(null);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Building2 className="text-ted-red" /> Sponsor Outreach
          </h1>
          <p className="text-gray-400 text-sm mt-1">Compose, preview, test, and send the official TEDxAmman 2027 partnership email.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showPreview) setShowPreview(false);
            else handleLoadPreview();
          }}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors ${showPreview ? 'bg-ted-red/10 border-ted-red/30 text-ted-red' : 'bg-zinc-800 border-zinc-700 text-gray-400 hover:text-white'}`}
        >
          {isLoadingPreview ? (
            <AlertCircle size={14} className="animate-spin" />
          ) : showPreview ? (
            <EyeOff size={14} />
          ) : (
            <Eye size={14} />
          )}
          {isLoadingPreview ? 'Refreshing…' : showPreview ? 'Hide Live Preview' : 'Open Live Preview'}
        </button>
      </div>

      {status && (
        <div className={`p-4 rounded-lg flex items-start gap-3 ${status.type === 'success' ? 'bg-green-900/20 text-green-400 border border-green-900/50' : 'bg-red-900/20 text-red-400 border border-red-900/50'}`}>
          {status.type === 'success' ? <CheckCircle2 className="mt-0.5 shrink-0" size={18} /> : <AlertCircle className="mt-0.5 shrink-0" size={18} />}
          <p>{status.text}</p>
        </div>
      )}

      <div className={`grid ${showPreview ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} gap-6`}>
        {/* Compose Form */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <form onSubmit={handleSend} className="space-y-5">

            {/* Sponsor Name */}
            <div>
              <label className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Sponsor / Company Name</label>
              <input
                type="text"
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                placeholder="e.g. Bank al Etihad"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-white focus:border-ted-red outline-none"
                required
              />
            </div>

            {/* Industry */}
            <div>
              <label className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-white focus:border-ted-red outline-none"
              >
                <option value="">Select industry...</option>
                {INDUSTRIES.map(ind => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1.5">Used to personalize the email wording.</p>
            </div>

            <section className="rounded-xl border border-zinc-800 bg-black/40 p-4 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white">
                  <SlidersHorizontal size={15} className="text-ted-red" /> Message editor
                </div>
                <p className="mt-1 text-xs text-zinc-500">Edits are sanitized on the server and update the exact preview automatically.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="recipient-names" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Contact name(s)</label>
                  <input
                    id="recipient-names"
                    maxLength={180}
                    value={recipientNames}
                    onChange={(event) => setRecipientNames(event.target.value)}
                    placeholder="e.g. Ms. Lina and team"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                  />
                </div>
                <div>
                  <label htmlFor="email-tone" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Tone</label>
                  <select
                    id="email-tone"
                    value={emailTone}
                    onChange={(event) => setEmailTone(event.target.value as 'formal' | 'warm' | 'concise')}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                  >
                    <option value="warm">Warm partnership</option>
                    <option value="formal">Formal executive</option>
                    <option value="concise">Concise introduction</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="subject-override" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Email subject (optional override)</label>
                <input
                  id="subject-override"
                  maxLength={140}
                  value={subjectOverride}
                  onChange={(event) => setSubjectOverride(event.target.value)}
                  placeholder="Leave blank for the official generated subject"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                />
              </div>

              <div>
                <label htmlFor="custom-opening" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Opening note (optional)</label>
                <textarea
                  id="custom-opening"
                  rows={3}
                  maxLength={1000}
                  value={customOpening}
                  onChange={(event) => setCustomOpening(event.target.value)}
                  placeholder="Add context from a meeting or introduction…"
                  className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                />
              </div>

              <div>
                <label htmlFor="partnership-focus" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Partnership focus (optional)</label>
                <textarea
                  id="partnership-focus"
                  rows={3}
                  maxLength={1000}
                  value={partnershipFocus}
                  onChange={(event) => setPartnershipFocus(event.target.value)}
                  placeholder="Specify the partnership opportunity, audience, or shared objective…"
                  className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                />
              </div>

              <div>
                <label htmlFor="next-step" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Requested next step (optional)</label>
                <textarea
                  id="next-step"
                  rows={2}
                  maxLength={700}
                  value={nextStep}
                  onChange={(event) => setNextStep(event.target.value)}
                  placeholder="Suggest a meeting, proposal review, or reply deadline…"
                  className="w-full resize-y rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <label htmlFor="cta-label" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Button label</label>
                  <input id="cta-label" maxLength={60} value={ctaLabel} onChange={(event) => setCtaLabel(event.target.value)} className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red" />
                </div>
                <div>
                  <label htmlFor="cta-url" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">Button URL</label>
                  <input id="cta-url" type="url" value={ctaUrl} onChange={(event) => setCtaUrl(event.target.value)} className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red" />
                </div>
              </div>
            </section>

            {/* Recipient Emails */}
            <div>
              <label className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">
                <span className="flex items-center gap-2"><Users size={14} /> Sponsor Team Recipients (To:)</span>
              </label>
              {recipientEmails.map((email, index) => (
                <div key={index} className="flex items-center gap-2 mb-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => updateRecipient(index, e.target.value)}
                    placeholder={`e.g. contact${index + 1}@company.com`}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2.5 text-white text-sm focus:border-ted-red outline-none"
                  />
                  {recipientEmails.length > 1 && (
                    <button type="button" onClick={() => removeRecipient(index)} className="p-2 text-gray-500 hover:text-red-400 transition-colors">
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={addRecipient} disabled={recipientEmails.length >= 10} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-ted-red transition-colors mt-1 disabled:cursor-not-allowed disabled:opacity-40">
                <Plus size={14} /> Add another recipient
              </button>
            </div>

            {/* CC Info (fixed) */}
            <div className="bg-zinc-950 border border-zinc-800/50 rounded-lg p-4">
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Auto CC (always included)</p>
              <div className="flex flex-wrap gap-1.5">
                {['sponsorship@tedxamman.org', 'a.alnazer@tedxamman.org', 't.sarayji@tedxamman.org', 'management@tedxamman.org', 'team-management@tedxamman.org'].map(email => (
                  <span key={email} className="px-2 py-1 bg-zinc-800 text-gray-400 text-[10px] rounded font-mono">{email}</span>
                ))}
              </div>

              {/* Dudin toggle */}
              <div className="mt-3 pt-3 border-t border-zinc-800/50 flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-400 font-medium">CC: dudin@unfpa.org</p>
                  <p className="text-[10px] text-gray-600">Include UNFPA contact</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIncludeDudin(!includeDudin)}
                  className={`transition-colors ${includeDudin ? 'text-ted-red' : 'text-gray-600'}`}
                >
                  {includeDudin ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
              </div>

              <div className="mt-3 border-t border-zinc-800/50 pt-3">
                <label htmlFor="manual-sponsor-cc" className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Additional CC (optional)
                </label>
                <input
                  id="manual-sponsor-cc"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={manualCcEmail}
                  onChange={(event) => setManualCcEmail(event.target.value)}
                  placeholder="name@organization.org"
                  aria-invalid={!manualCcIsValid}
                  className={`w-full rounded-lg border bg-zinc-900 px-3 py-2 text-sm text-white outline-none transition-colors ${manualCcIsValid ? 'border-zinc-800 focus:border-ted-red' : 'border-red-500'}`}
                />
                {!manualCcIsValid && <p className="mt-1.5 text-[10px] text-red-400">Enter one complete email address.</p>}
                <p className="mt-1.5 text-[10px] text-gray-600">This address applies to this sponsorship email only.</p>
              </div>

              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-3 mb-1">Auto BCC (archive)</p>
              <div className="flex flex-wrap gap-1.5">
                {['ahmadghazinazer@gmail.com', 'tareqsarayji@gmail.com', 'TEDxAmmanarchive@gmail.com'].map(email => (
                  <span key={email} className="px-2 py-1 bg-zinc-800 text-gray-400 text-[10px] rounded font-mono">{email}</span>
                ))}
              </div>
            </div>

            {/* Test Send Section */}
            <div className="border-t border-zinc-800 pt-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Test Email Address</label>
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="name@tedxamman.org"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-sm focus:border-ted-red outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={isSendingTest || !sponsorName.trim() || !emailPattern.test(testEmail.trim())}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-sm font-bold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <TestTube2 size={16} />
                  {isSendingTest ? 'Sending…' : 'Send Test'}
                </button>
              </div>
              <p className="text-[10px] text-gray-600 mt-1.5">Sends a preview to the specified address only. No CC/BCC.</p>
            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={isLoading || !sponsorName.trim() || validEmails.length === 0 || !manualCcIsValid}
              className="w-full flex justify-center items-center gap-2 bg-ted-red hover:bg-red-700 text-white font-bold py-4 rounded-lg transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Sending Partnership Email...' : (
                <>
                  <Send size={20} />
                  Send to {sponsorName.trim() || 'Sponsor'}{validEmails.length > 0 ? ` (${validEmails.length} recipient${validEmails.length > 1 ? 's' : ''})` : ''}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Live Preview Panel */}
        {showPreview && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden flex flex-col h-full min-h-[600px]">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2 bg-zinc-950">
              <Eye size={14} className="text-ted-red" />
              <span className="text-xs font-bold text-white">Exact Email Preview</span>
              {isLoadingPreview && <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-ted-red">Updating…</span>}
            </div>

            {previewData ? (
              <>
                <div className="bg-zinc-900 px-4 py-3 border-b border-zinc-800 space-y-1">
                  <div className="flex text-xs">
                    <span className="text-gray-500 w-16">Subject:</span>
                    <span className="text-white font-bold">{previewData.subject}</span>
                  </div>
                  <div className="flex text-xs">
                    <span className="text-gray-500 w-16">To:</span>
                    <span className="text-gray-300 break-all">{previewData.to || '(No valid recipient emails yet)'}</span>
                  </div>
                  {previewData.cc && (
                    <div className="flex text-xs">
                      <span className="text-gray-500 w-16">CC:</span>
                      <span className="text-gray-400 break-all">{previewData.cc}</span>
                    </div>
                  )}
                  {previewData.bcc && (
                    <div className="flex text-xs">
                      <span className="text-gray-500 w-16">BCC:</span>
                      <span className="text-gray-400 break-all">{previewData.bcc}</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 bg-black overflow-hidden relative">
                  <iframe
                    title="Email Preview"
                    sandbox=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full border-none bg-black"
                    srcDoc={previewData.html}
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-center bg-black">
                <div>
                  <AlertCircle size={32} className="mx-auto text-zinc-700 mb-3 animate-spin" />
                  <p className="text-gray-500 text-sm">Generating exact email layout...</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
