import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

interface SEOProps {
  title: string;
  description: string;
  path?: string;
  /** Optional per-page OG image URL (absolute or relative). Falls back to the site default. */
  image?: string;
  /** Override og:type. Defaults to 'website'. */
  type?: 'website' | 'article';
  noIndex?: boolean;
}

// Existing 1200×630 branded image served from /public.
const DEFAULT_OG_IMAGE = 'https://tedxamman.org/og-default.jpg';

export const SEO = ({ title, description, path, image, type = 'website', noIndex = false }: SEOProps) => {
  const location = useLocation();
  const baseUrl = 'https://tedxamman.org';
  const canonicalPath = path && path !== '*' ? path : location.pathname;
  const fullUrl = `${baseUrl}${canonicalPath === '/' ? '/' : canonicalPath.replace(/\/$/, '')}`;
  const privatePage = /^\/(admin|invite|org-invite|interview)(\/|$)/.test(location.pathname);
  const ogImage = image
    ? (image.startsWith('http') ? image : `${baseUrl}${image}`)
    : DEFAULT_OG_IMAGE;
  const fullTitle = /TEDxAmman/i.test(title) ? title : `${title} | TEDxAmman`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="title" content={fullTitle} />
      <meta name="robots" content={noIndex || privatePage ? 'noindex, nofollow' : 'index, follow'} />
      <meta name="description" content={description} />
      {!noIndex && !privatePage && <link rel="canonical" href={fullUrl} />}
      {!noIndex && !privatePage && <link rel="alternate" hrefLang="en" href={fullUrl} />}

      {/* OpenGraph */}
      <meta property="og:type" content={type} />
      {!noIndex && !privatePage && <meta property="og:url" content={fullUrl} />}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:site_name" content="TEDxAmman" />
      <meta property="og:locale" content="en_US" />

      {/* Twitter / X Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@tedx_amman" />
      {!noIndex && !privatePage && <meta name="twitter:url" content={fullUrl} />}
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />
    </Helmet>
  );
};
