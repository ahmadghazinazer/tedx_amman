import frontRowGuests from '../../assets/moments/2025/distinguished-guests.webp';

export function DistinguishedGuestPhoto() {
  return <figure className="p25-guest-photo">
    <img src={frontRowGuests} alt="Guests seated in armchairs in front of the theatre’s stone tiers"
      width={1066} height={1600} loading="lazy" decoding="async" />
    <figcaption>Front-row guests at the Roman Theatre</figcaption>
  </figure>;
}
