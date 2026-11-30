// Keep contact forms, checkout, chat and staff tools in unmeasured documents.
const marketingPaths = new Set([
  '/speakers', '/location', '/schedule', '/theme', '/legacy', '/media',
  '/ourteam', '/our-team', '/team', '/past-talks', '/happynewyear',
]);

type PageAddress = Pick<URL, 'pathname' | 'search'>;

export function isMarketingPage(url: PageAddress) {
  return !url.search && marketingPaths.has(url.pathname.replace(/\/$/, '') || '/');
}

function pageReferrerPolicy(url: PageAddress) {
  // Bank-hosted checkout frames can identify the merchant through its origin.
  return isMarketingPage(url) || /^\/tickets\/?$/.test(url.pathname) ? 'strict-origin' : 'no-referrer';
}

export function initializeMarketing() {
  const source = new URL(window.location.href);
  const referrer = document.querySelector<HTMLMetaElement>('meta[name="referrer"]');
  if (referrer) referrer.content = pageReferrerPolicy(source);
  if (source.hostname !== 'tedxamman.org' || source.protocol !== 'https:') return;
  const measuredDocument = isMarketingPage(source);
  const documentPolicy = pageReferrerPolicy(source);

  // A loaded vendor script cannot be unloaded. Cross the boundary with a real
  // navigation, before the SPA (or a history listener) sees the next address.
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = window.history[method].bind(window.history);
    window.history[method] = (data, unused, next) => {
      const target = next == null ? null : new URL(next, window.location.href);
      if (target?.origin === source.origin && (
        isMarketingPage(target) !== measuredDocument || pageReferrerPolicy(target) !== documentPolicy
      )) {
        if (method === 'replaceState') window.location.replace(target.href);
        else window.location.assign(target.href);
        return;
      }
      original(data, unused, next);
    };
  }
  if (!measuredDocument) return;
  const script = document.createElement('script');
  script.src = '/analytics.js';
  script.referrerPolicy = 'no-referrer';
  document.head.appendChild(script);
}
