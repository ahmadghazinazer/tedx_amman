import { Helmet } from 'react-helmet-async';
import { getConferenceYear, isPublishedSetting, isThemeAnnounced, useSiteSettings } from '../context/SiteSettingsContext';

export const EventSchema = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const startDate = new Date(settings.conferenceDate);
  const endDate = new Date(startDate.getTime() + 12 * 60 * 60 * 1000);
  const venuePublished = isPublishedSetting(settings.venueName);
  const themeRevealed = isThemeAnnounced(settings);
  const eventDescription = themeRevealed
    ? `TEDxAmman ${conferenceYear}: ${settings.themeName}. ${settings.themeTagline} An independently organized TEDx conference in Amman, Jordan.`
    : `TEDxAmman ${conferenceYear}, an independently organized TEDx conference in Amman.`;
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Event",
    "name": themeRevealed ? `TEDxAmman ${conferenceYear}: ${settings.themeName}` : `TEDxAmman ${conferenceYear}`,
    "description": eventDescription,
    "eventStatus": "https://schema.org/EventScheduled",
    "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
    "location": {
      "@type": "Place",
      "name": venuePublished ? settings.venueName : "Amman, Jordan",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Amman",
        "addressRegion": "Amman",
        "addressCountry": "JO"
      }
    },
    "organizer": {
      "@type": "Organization",
      "name": "TEDxAmman",
      "url": "https://TEDxAmman.org"
    },
    "offers": {
      "@type": "Offer",
      "availability": settings.statusTicketSales === 'SOLD_OUT'
        ? "https://schema.org/SoldOut"
        : settings.statusTicketSales === 'OPEN'
          ? "https://schema.org/InStock"
          : "https://schema.org/PreOrder",
      "url": "https://TEDxAmman.org/tickets"
    }
  };

  // The date-surprise toggle must not leak the unpublished date through SEO metadata.
  if (!settings.dateSurpriseMode && Number.isFinite(startDate.getTime())) {
    schema.startDate = startDate.toISOString();
    schema.endDate = endDate.toISOString();
  }

  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify(schema)}
      </script>
    </Helmet>
  );
};
