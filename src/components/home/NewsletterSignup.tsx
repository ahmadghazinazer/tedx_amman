import { useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FormPrivacyLink } from '../FormPrivacyLink';
import { FiArrowRight, FiArrowUpRight, FiCheck } from 'react-icons/fi';
import { getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { fetchNetlifyFunction } from '../../utils/api';
import './NewsletterSignup.css';

export default function NewsletterSignup() {
    const { settings } = useSiteSettings();
    const conferenceYear = getConferenceYear(settings);
    const reducedMotion = useReducedMotion();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSubmitting) return;
        setIsSubmitting(true);
        setError('');
        const formData = new FormData(event.currentTarget);
        try {
            const response = await fetchNetlifyFunction('newsletter-subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: formData.get('email') })
            });
            if (!response.ok) throw new Error('Subscription failed');
            setIsSubmitted(true);
        } catch {
            setError('We couldn’t save your subscription. Please try again in a moment.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <section id="newsletter" className="home-newsletter" aria-labelledby="home-newsletter-title">
            <div className="home-newsletter__x" aria-hidden="true">x</div>
            <motion.div
                className="home-newsletter__shell"
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: reducedMotion ? 0 : 0.6 }}
            >
                <p className="home-newsletter__eyebrow">TEDxAmman {conferenceYear}<span aria-hidden="true">/</span>The next chapter</p>
                <div className="home-newsletter__main">
                    <div className="home-newsletter__intro">
                        <h2 id="home-newsletter-title">Stay curious.<br /><span>Stay connected.</span></h2>
                        <p>Ideas don’t end at the red circle.<br />Be part of what comes next.</p>
                    </div>
                    <div className="home-newsletter__signup">
                        <p className="home-newsletter__label">The inside story</p>
                        <h3>Your next idea starts here.</h3>
                        <p className="home-newsletter__description">Speaker announcements, ticket releases and stories from our community. Straight to your inbox.</p>
                        {isSubmitted ? (
                            <div className="home-newsletter__success" role="status">
                                <FiCheck aria-hidden="true" />
                                <div><h4>You’re on the list.</h4><p>Thank you for connecting with TEDxAmman. Your subscription request has been received.</p></div>
                            </div>
                        ) : (
                            <form name="newsletter" onSubmit={handleSubmit} aria-busy={isSubmitting}>
                                <label htmlFor="home-newsletter-email">Email address</label>
                                <div className="home-newsletter__input-row">
                                    <input id="home-newsletter-email" type="email" name="email" autoComplete="email" required placeholder="you@example.com" disabled={isSubmitting} aria-describedby={error ? 'home-newsletter-error home-newsletter-privacy' : 'home-newsletter-privacy'} />
                                    <button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Joining…' : 'Keep me updated'}<FiArrowRight aria-hidden="true" /></button>
                                </div>
                                {error && <p id="home-newsletter-error" className="home-newsletter__error" role="alert">{error}</p>}
                            </form>
                        )}
                        <p id="home-newsletter-privacy" className="home-newsletter__privacy">Unsubscribe anytime. <FormPrivacyLink /></p>
                    </div>
                </div>
                <div className="home-newsletter__bottom">
                    <p>Beyond Why. <span>A shared future.</span></p>
                    <nav aria-label="More ways to connect">
                        <Link to="/about#questions">Have a question?<FiArrowUpRight aria-hidden="true" /></Link>
                        <Link to="/ai-agent">Ask Nashmi<FiArrowUpRight aria-hidden="true" /></Link>
                    </nav>
                </div>
            </motion.div>
        </section>
    );
}
