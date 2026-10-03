import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import heroImage from '../assets/nomination_hero-optimized.webp';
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

export default function SpeakerNomination() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);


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
    if (checked) {
      if (selectedCategories.length < 3) {
        setSelectedCategories([...selectedCategories, value]);
      } else {
        e.target.checked = false; // Prevent checking more than 3
      }
    } else {
      setSelectedCategories(selectedCategories.filter(c => c !== value));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus('submitting');
    setSubmissionError('');

    const myForm = event.currentTarget;
    const submissionData = new FormData(myForm);

    // Check if categories are missing
    if (selectedCategories.length === 0) {
      alert("Please select at least one Category.");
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error('Form submission error:', error);
      setSubmissionError(error instanceof Error ? error.message : 'Unable to submit your nomination.');
      setFormStatus('error');
    }
  };

  return (
    <>
      <SEO title={`Nominate a Speaker - TEDxAmman ${conferenceYear}`} description={`Nominate an inspiring speaker for TEDxAmman ${conferenceYear}. Help us discover voices and ideas that deserve to be heard.`} />
      <div className="bg-[#fcfcfc] font-sans text-gray-900 pb-24 overflow-x-hidden">

        {/* 1. Hero Section */}
        <section className="relative h-[100dvh]">
          <div className="absolute inset-0">
            <img
              src={heroImage}
              alt="TEDx Speaker"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/50 to-black/85" />
          </div>
          <div className="relative z-10 h-full max-w-4xl mx-auto px-6 flex flex-col items-center justify-center text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h1 className="text-5xl md:text-[5rem] font-bold text-white mb-6 tracking-tight drop-shadow-lg">
                Speaker <span className="text-ted-red">Nomination</span>
              </h1>
              <p className="text-lg md:text-[1.35rem] text-gray-200 mt-2 font-light drop-shadow-md max-w-3xl mx-auto leading-relaxed">
                Use this form to suggest a speaker for a future TEDx Conference. Before you get started, please see TEDx guidelines for speaking <a href="https://www.ted.com/about/conferences/speaking-at-tedx" target="_blank" rel="noopener noreferrer" className="text-ted-red hover:text-white transition-colors font-medium">here</a>.
              </p>
            </motion.div>
          </div>
        </section>

        {/* 2. Form Container / Closed State */}
        <section className="max-w-4xl mx-auto px-4 md:px-0 -mt-10 relative z-20">
          {settings.statusSpeakerNominations === 'CLOSED' ? (
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 text-center py-20 px-6">
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h2 className="text-3xl font-black text-gray-900 mb-4">Nominations are Closed</h2>
              <p className="text-gray-500 text-lg max-w-lg mx-auto leading-relaxed">
                We are no longer accepting speaker nominations for TEDxAmman {conferenceYear}. Thank you to everyone who submitted ideas!
              </p>
            </div>
          ) : formStatus === 'success' ? (
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 text-center py-20 px-8 max-w-2xl mx-auto">
              <div className="w-20 h-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-3xl font-black text-gray-900 mb-4">Nomination Received!</h2>
              <p className="text-gray-600 text-lg max-w-lg mx-auto leading-relaxed mb-8">
                Thank you for helping us find brilliant ideas and speakers for TEDxAmman {conferenceYear}. Your nomination is securely stored in our curation system, and a confirmation email has been requested.
              </p>
              {submissionReference && (
                <div className="mb-8 rounded-xl border border-red-100 bg-red-50 px-5 py-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Nomination reference</p>
                  <p className="mt-1 text-xl font-black tracking-wide text-ted-red">{submissionReference}</p>
                  <p className="mt-2 text-xs text-gray-500">Keep this reference for future correspondence.</p>
                </div>
              )}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={() => setFormStatus('idle')}
                  className="px-8 py-3.5 bg-ted-red text-white rounded-full font-bold text-sm hover:bg-red-700 transition-colors shadow-md hover:shadow-lg"
                >
                  Nominate Another Speaker
                </button>
                <Link
                  to="/"
                  className="px-8 py-3.5 bg-gray-100 text-gray-700 rounded-full font-bold text-sm hover:bg-gray-200 transition-colors"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
            <>
              {formStatus === 'error' && (
                <div className="mb-8 bg-red-50 border border-red-200 text-red-800 p-6 rounded-2xl shadow-sm text-center">
                  <h3 className="text-xl font-bold mb-2">Submission Issue</h3>
                  <p>{submissionError || 'There was a problem submitting your nomination.'} Please try again or email us directly at <a href={`mailto:${settings.contactEmail || 'info@tedxamman.org'}`} className="underline font-bold">{settings.contactEmail || 'info@tedxamman.org'}</a>.</p>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="space-y-12"
              >
            <p className="hidden">
              <label>Don't fill this out if you're human: <input name="bot-field" /></label>
            </p>

            {/* Section 1: About You */}
            <div className="bg-white rounded-[1rem] shadow-[0_2px_15px_rgba(0,0,0,0.06)] overflow-hidden border border-gray-100">
              <div className="h-[6px] bg-ted-red w-full"></div>
              <div className="p-8 md:p-12">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-10 h-10 rounded-[10px] bg-ted-red text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                    1
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#111827]">About <span className="text-ted-red">You</span></h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  {/* Nominator First Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="nominatorFirstName" className="block text-[0.85rem] font-bold text-[#111827]">
                      First Name <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        name="nominatorFirstName"
                        id="nominatorFirstName"
                        required
                        value={formData.nominatorFirstName}
                        onChange={handleInputChange}
                        className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                        placeholder="First Name"
                      />
                    </label>
                  </div>

                  {/* Nominator Last Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="nominatorLastName" className="block text-[0.85rem] font-bold text-[#111827]">
                      Last Name <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        name="nominatorLastName"
                        id="nominatorLastName"
                        required
                        value={formData.nominatorLastName}
                        onChange={handleInputChange}
                        className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                        placeholder="Last Name"
                      />
                    </label>
                  </div>

                  {/* Nominator Email */}
                  <div className="space-y-1.5">
                    <label htmlFor="nominatorEmail" className="block text-[0.85rem] font-bold text-[#111827]">
                      Email Address <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </span>
                      <input
                        type="email"
                        name="nominatorEmail"
                        id="nominatorEmail"
                        required
                        value={formData.nominatorEmail}
                        onChange={handleInputChange}
                        className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                        placeholder="email@example.com"
                      />
                    </label>
                  </div>

                  {/* Nominator Phone */}
                  <div className="space-y-1.5">
                    <label htmlFor="nominatorPhone" className="block text-[0.85rem] font-bold text-[#111827]">
                      Telephone <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </span>
                      <input
                        type="tel"
                        name="nominatorPhone"
                        id="nominatorPhone"
                        required
                        value={formData.nominatorPhone}
                        onChange={handleInputChange}
                        className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                        placeholder="+962 7X XXX XXXX"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: About the Nominee */}
            <div className="bg-white rounded-[1rem] shadow-[0_2px_15px_rgba(0,0,0,0.06)] overflow-hidden border border-gray-100">
              <div className="h-[6px] bg-ted-red w-full"></div>
              <div className="p-8 md:p-12">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-10 h-10 rounded-[10px] bg-ted-red text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                    2
                  </div>
                  <h2 className="text-2xl font-extrabold text-[#111827]">About the <span className="text-ted-red">Nominee</span></h2>
                </div>

                {/* Self Nomination Toggle */}
                <div className="mb-8">
                  <label className="flex items-start gap-4 cursor-pointer w-full bg-[#fbfcfd] border border-gray-200 border-dashed rounded-[0.5rem] p-5 hover:border-ted-red/30 transition-colors">
                    <div className="relative flex items-center mt-0.5 shrink-0 bg-gray-400 rounded w-5 h-5 flex justify-center items-center">
                      <input
                        type="checkbox"
                        name="isSelfNomination"
                        checked={formData.isSelfNomination}
                        onChange={handleInputChange}
                        className="peer w-5 h-5 opacity-0 absolute cursor-pointer"
                      />
                      {formData.isSelfNomination && (
                        <svg className="w-3.5 h-3.5 text-white pointer-events-none" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-[#111827] text-sm md:text-base">I am nominating myself</div>
                      <div className="text-[0.8rem] text-gray-400 font-medium">Check this if you're proposing your own talk idea</div>
                    </div>
                  </label>

                  <AnimatePresence>
                    {formData.isSelfNomination && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3 bg-[#fff1f1] text-ted-red px-5 py-3 rounded-[0.5rem] text-[0.8rem] font-bold flex gap-2 overflow-hidden"
                      >
                        <span className="text-base leading-none">✓</span> Your contact information from above will be used for the nominee details.
                        <input type="hidden" name="nomineeFirstName" value={formData.nominatorFirstName} />
                        <input type="hidden" name="nomineeLastName" value={formData.nominatorLastName} />
                        <input type="hidden" name="nomineeEmail" value={formData.nominatorEmail} />
                        <input type="hidden" name="nomineePhone" value={formData.nominatorPhone} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {!formData.isSelfNomination && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
                    {/* Nominee First Name */}
                    <div className="space-y-1.5">
                      <label htmlFor="nomineeFirstName" className="block text-[0.85rem] font-bold text-[#111827]">
                        First Name <span className="text-ted-red">*</span>
                      </label>
                      <label className="relative flex items-center">
                        <span className="absolute left-4 text-gray-400">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </span>
                        <input
                          type="text"
                          name="nomineeFirstName"
                          id="nomineeFirstName"
                          required={!formData.isSelfNomination}
                          defaultValue=""
                          className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                          placeholder="First Name"
                        />
                      </label>
                    </div>

                    {/* Nominee Last Name */}
                    <div className="space-y-1.5">
                      <label htmlFor="nomineeLastName" className="block text-[0.85rem] font-bold text-[#111827]">
                        Last Name <span className="text-ted-red">*</span>
                      </label>
                      <label className="relative flex items-center">
                        <span className="absolute left-4 text-gray-400">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </span>
                        <input
                          type="text"
                          name="nomineeLastName"
                          id="nomineeLastName"
                          required={!formData.isSelfNomination}
                          defaultValue=""
                          className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                          placeholder="Last Name"
                        />
                      </label>
                    </div>

                    {/* Nominee Email */}
                    <div className="space-y-1.5">
                      <label htmlFor="nomineeEmail" className="block text-[0.85rem] font-bold text-[#111827]">
                        Email Address <span className="text-ted-red">*</span>
                      </label>
                      <label className="relative flex items-center">
                        <span className="absolute left-4 text-gray-400">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </span>
                        <input
                          type="email"
                          name="nomineeEmail"
                          id="nomineeEmail"
                          required={!formData.isSelfNomination}
                          defaultValue=""
                          className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                          placeholder="email@example.com"
                        />
                      </label>
                    </div>

                    {/* Nominee Phone */}
                    <div className="space-y-1.5">
                      <label htmlFor="nomineePhone" className="block text-[0.85rem] font-bold text-[#111827]">
                        Telephone <span className="text-ted-red">*</span>
                      </label>
                      <label className="relative flex items-center">
                        <span className="absolute left-4 text-gray-400">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </span>
                        <input
                          type="tel"
                          name="nomineePhone"
                          id="nomineePhone"
                          required={!formData.isSelfNomination}
                          defaultValue=""
                          className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                          placeholder="+962 7X XXX XXXX"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-8">
                  {/* Nominee City */}
                  <div className="space-y-1.5">
                    <label htmlFor="nomineeCity" className="block text-[0.85rem] font-bold text-[#111827]">
                      City <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        name="nomineeCity"
                        id="nomineeCity"
                        required
                        defaultValue=""
                        placeholder="Amman"
                        className="w-full pl-11 pr-4 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 placeholder:font-light text-[0.95rem]"
                      />
                    </label>
                  </div>

                  {/* Nominee Country */}
                  <div className="space-y-1.5">
                    <label htmlFor="nomineeCountry" className="block text-[0.85rem] font-bold text-[#111827]">
                      Country <span className="text-ted-red">*</span>
                    </label>
                    <label className="relative flex items-center">
                      <span className="absolute left-4 text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                        </svg>
                      </span>
                      <select
                        name="nomineeCountry"
                        id="nomineeCountry"
                        required
                        defaultValue=""
                        className="w-full pl-11 pr-10 py-3 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 appearance-none text-[0.95rem]"
                      >
                        <option value="" disabled>Select a country</option>
                        {countriesList.map(country => (
                          <option value={country} key={country}>{country}</option>
                        ))}
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-gray-400">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.15rem] w-[1.15rem]" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Gender Radio Group */}
                <div className="mb-8">
                  <label className="block text-[0.85rem] font-bold text-[#111827] mb-3">
                    Gender <span className="text-ted-red">*</span>
                  </label>
                  <div className="flex flex-col gap-3">
                    {['Male', 'Female', 'Other'].map(gender => (
                      <label key={gender} className="flex items-center gap-3 cursor-pointer group bg-transparent py-1 transition-colors w-fit">
                        <div className="relative flex items-center shrink-0">
                          <input
                            type="radio"
                            name="gender"
                            value={gender}
                            required
                            className="peer w-[1.125rem] h-[1.125rem] border-[1.5px] border-gray-300 hover:border-ted-red rounded-full focus:ring-ted-red focus:border-ted-red text-ted-red appearance-none cursor-pointer transition-all bg-white"
                          />
                          <div className="absolute inset-0 m-auto w-[6px] h-[6px] bg-ted-red rounded-full scale-0 peer-checked:scale-100 transition-transform pointer-events-none"></div>
                        </div>
                        <span className="text-[#111827] text-[0.95rem] font-medium">{gender}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Textareas */}
                <div className="space-y-8">
                  <div className="space-y-1.5">
                    <label htmlFor="nomineeBio" className="block text-[0.85rem] font-bold text-[#111827]">
                      Biography & Connection to Topic <span className="text-ted-red">*</span>
                    </label>
                    <p className="text-[0.8rem] text-gray-500 font-medium pb-1">Please share a brief biography that includes information about this potential future TEDx speaker’s connection to their talk topic.</p>
                    <textarea
                      name="nomineeBio"
                      id="nomineeBio"
                      required
                      rows={4}
                      className="w-full p-4 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 text-[0.95rem] resize-y"
                    ></textarea>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="uniqueIdea" className="block text-[0.85rem] font-bold text-[#111827]">
                      Unique Idea <span className="text-ted-red">*</span>
                    </label>
                    <p className="text-[0.8rem] text-gray-500 font-medium pb-1">In a few sentences, please describe the core of the talk idea, and what makes the talk idea new.</p>
                    <textarea
                      name="uniqueIdea"
                      id="uniqueIdea"
                      required
                      rows={4}
                      className="w-full p-4 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 text-[0.95rem] resize-y"
                    ></textarea>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="keyTakeaway" className="block text-[0.85rem] font-bold text-[#111827]">
                      Key Takeaway <span className="text-ted-red">*</span>
                    </label>
                    <p className="text-[0.8rem] text-gray-500 font-medium pb-1">In one sentence, what is the key takeaway that you want the audience to know or feel after hearing this talk?</p>
                    <textarea
                      name="keyTakeaway"
                      id="keyTakeaway"
                      required
                      rows={3}
                      className="w-full p-4 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 placeholder:text-gray-400 text-[0.95rem] resize-y"
                    ></textarea>
                  </div>

                  <div>
                    <label className="block text-[0.85rem] font-bold text-[#111827] mb-4">
                      Categories (Select up to 3) <span className="text-ted-red">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-3 gap-x-6">
                      {categoriesList.map(category => (
                        <label key={category} className="flex items-center gap-3 py-1 cursor-pointer group transition-colors">
                          <div className="relative flex items-center shrink-0">
                            <input
                              type="checkbox"
                              name="categories[]"
                              value={category}
                              onChange={handleCategoryChange}
                              checked={selectedCategories.includes(category)}
                              className="peer w-[1.125rem] h-[1.125rem] border-[1.5px] border-gray-300 rounded-[3px] focus:ring-ted-red focus:border-ted-red text-ted-red checked:bg-ted-red cursor-pointer appearance-none transition-all bg-white"
                            />
                            <svg className="absolute w-[1.125rem] h-[1.125rem] text-white pointer-events-none opacity-0 peer-checked:opacity-100 p-0.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <span className="text-[#111827] text-[0.95rem] font-medium">{category}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Links & Resources */}
                <div className="mt-12 space-y-8">
                  <h3 className="text-[1.1rem] font-bold flex items-center gap-2 mb-6 text-gray-900">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.1rem] w-[1.1rem] text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    Links & Resources
                  </h3>

                  <div className="space-y-8">
                    <div className="space-y-1.5">
                      <label htmlFor="previousSpeaking" className="block text-[0.85rem] font-bold text-[#111827]">Previous Speaking Experience</label>
                      <p className="text-[0.8rem] text-gray-500 font-medium pb-1">Has this person spoken publicly before? If so, where?</p>
                      <input
                        type="text"
                        name="previousSpeaking"
                        id="previousSpeaking"
                        className="w-full p-3.5 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 text-[0.95rem]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="videoLinks" className="block text-[0.85rem] font-bold text-[#111827] flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.1rem] w-[1.1rem] text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Video/Audio Links
                      </label>
                      <p className="text-[0.8rem] text-gray-500 font-medium pb-1">Links to YouTube, Vimeo, podcasts, or any media featuring the speaker</p>
                      <textarea
                        name="videoLinks"
                        id="videoLinks"
                        rows={3}
                        className="w-full p-4 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 text-[0.95rem] resize-y"
                      ></textarea>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="articleLinks" className="block text-[0.85rem] font-bold text-[#111827] flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.1rem] w-[1.1rem] text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                        </svg>
                        Article Links
                      </label>
                      <p className="text-[0.8rem] text-gray-500 font-medium pb-1">Links to news articles, blog posts, or web pages about the speaker</p>
                      <textarea
                        name="articleLinks"
                        id="articleLinks"
                        rows={3}
                        className="w-full p-4 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 text-[0.95rem] resize-y"
                      ></textarea>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="cvLink" className="block text-[0.85rem] font-bold text-[#111827] flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-[1.1rem] w-[1.1rem] text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                        CV/Resume Link
                      </label>
                      <p className="text-[0.8rem] text-gray-500 font-medium pb-1">Link to LinkedIn profile, personal website, or online CV</p>
                      <input
                        type="url"
                        name="cvLink"
                        id="cvLink"
                        className="w-full p-3.5 bg-[#fbfcfd] border border-gray-100 rounded-[0.5rem] focus:ring-2 focus:ring-ted-red/20 focus:border-ted-red transition-all duration-300 outline-none text-gray-900 text-[0.95rem]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Privacy & Submit */}
            <div className="bg-[#f9fafb] p-6 lg:p-8 rounded-[1rem] border border-gray-200 shadow-sm mt-8">
              <label className="flex items-start gap-4 cursor-pointer group">
                <div className="relative flex items-center shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    name="consent"
                    required
                    className="peer w-[1.35rem] h-[1.35rem] border-[1.5px] border-gray-300 rounded focus:ring-ted-red focus:border-ted-red text-ted-red checked:bg-ted-red cursor-pointer appearance-none transition-all bg-white"
                  />
                  <svg className="absolute w-[1.35rem] h-[1.35rem] text-white pointer-events-none opacity-0 peer-checked:opacity-100 p-0.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="text-[0.9rem] text-gray-600 leading-relaxed font-medium">
                  <p className="font-bold text-[#111827] text-base mb-3 border-b border-gray-200 pb-2">Before submitting your nomination, please review how TED / TEDx processes the personal information you provide to us:</p>
                  <ul className="list-disc pl-5 space-y-2 mb-4">
                    <li>We will evaluate your nomination and will share this information with staff members and third parties selected to review speaker nominations.</li>
                    <li>There is no deadline for nominating a speaker. If you've submitted a nomination, it will stay in our database to be considered for future conferences.</li>
                    <li>Your information will be processed in accordance with TED's privacy policy.</li>
                  </ul>
                  <p className="font-bold text-[#111827] mt-3">By checking this box, I consent and agree to TED / TEDx processing my information as defined above.</p>
                </div>
              </label>
            </div>

            <div className="flex justify-center flex-col items-center pt-8">
              <button
                type="submit"
                disabled={formStatus === 'submitting'}
                className={`inline-flex items-center justify-center gap-2 px-10 py-4 text-base rounded-[2rem] font-bold text-white transition-all duration-300 shadow-[0_5px_15px_rgba(230,43,30,0.2)] hover:shadow-[0_8px_25px_rgba(230,43,30,0.3)] hover:-translate-y-0.5 ${formStatus === 'submitting'
                  ? 'bg-gray-400 cursor-not-allowed shadow-none hover:shadow-none hover:-translate-y-0'
                  : 'bg-ted-red hover:bg-[#e62b1e]/90'
                  }`}
              >
                {formStatus === 'submitting' ? 'Submitting...' : 'Submit Nomination'}
                {formStatus !== 'submitting' && (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-[1.2rem] h-[1.2rem] -rotate-45" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                )}
              </button>
            </div>
          </form>
          </>
          )}
        </section>
      </div>
    </>
  );
}
