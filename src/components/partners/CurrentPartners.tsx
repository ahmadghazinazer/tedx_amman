import { FiArrowDown, FiArrowUp, FiArrowUpRight } from 'react-icons/fi';
import { CONFIRMED_PARTNERS_2027, PARTNER_PACKAGES_2027, type ConfirmedPartner2027 } from '../../content/partners2027';
import SponsorCallRequest from '../SponsorCallRequest';
import psutLogo from '../../assets/psut.png?optimized';
import theatreDay from '../../assets/moments/2025/theatre-day.webp?optimized';

const logos: Record<ConfirmedPartner2027['id'], string> = { psut: psutLogo };
const partners: readonly ConfirmedPartner2027[] = CONFIRMED_PARTNERS_2027;

function PartnerFeature({ partner }: { partner: ConfirmedPartner2027 }) {
  const category = PARTNER_PACKAGES_2027.find(item => item.id === partner.package);
  return (
    <article className="partners-feature" id={`partner-2027-${partner.id}`} data-confirmed-partner={partner.id} aria-labelledby={`partner-2027-${partner.id}-name`}>
      <div className="partners-feature-logo">
        <img src={logos[partner.id]} alt={`${partner.abbreviation} logo`} loading="lazy" decoding="async" />
      </div>
      <div className="partners-feature-story">
        <img className="partners-feature-venue" src={theatreDay} alt="" loading="lazy" decoding="async" />
        <p className="partners-feature-role">{partner.role}</p>
        <h3 id={`partner-2027-${partner.id}-name`}>{partner.name}</h3>
        <p className="partners-feature-description">{partner.description}</p>
        <div className="partners-feature-links">
          <a href={partner.website} target="_blank" rel="noopener noreferrer">Visit {partner.abbreviation}<FiArrowUpRight aria-hidden="true" /></a>
          {category && <a href={`#partners-2027-${category.id}`}>{category.label}<FiArrowDown aria-hidden="true" /></a>}
        </div>
      </div>
    </article>
  );
}

export default function CurrentPartners() {
  return (
    <section className="sponsors-current" id="partners-2027" aria-labelledby="partners-2027-heading">
      <div className="sponsors-current-shell">
        <header className="partners-directory-heading">
          <h2 id="partners-2027-heading">Our <span>2027</span> partners.</h2>
          <a className="sponsors-text-link" href="#legacy">Explore our 2025 partners <FiArrowDown aria-hidden="true" /></a>
        </header>

        {partners.map(partner => <PartnerFeature key={partner.id} partner={partner} />)}

        <section className="partners-categories" aria-labelledby="partnership-packages-heading">
          <header>
            <h3 id="partnership-packages-heading">Partnership packages</h3>
            <p>Choose a category to start a conversation with our partnerships team.</p>
          </header>
          <div className="partners-category-list">
            {PARTNER_PACKAGES_2027.map(category => {
              const confirmed = partners.filter(partner => partner.package === category.id);
              return (
                <section className="partners-category" key={category.id} id={`partners-2027-${category.id}`} aria-labelledby={`partners-2027-${category.id}-heading`} data-application-category={category.label}>
                  <h4 id={`partners-2027-${category.id}-heading`}>{category.label}</h4>
                  <div className="partners-category-status">
                    {confirmed.length ? confirmed.map(partner => (
                      <a key={partner.id} href={`#partner-2027-${partner.id}`}>{partner.abbreviation} · {partner.role}<FiArrowUp aria-hidden="true" /></a>
                    )) : <p>Partner announcement coming soon.</p>}
                  </div>
                  <SponsorCallRequest label="Apply now" partnershipCategory={category.label} className="partners-category-action" />
                </section>
              );
            })}
          </div>
        </section>
      </div>
    </section>
  );
}
