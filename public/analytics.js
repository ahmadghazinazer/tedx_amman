// External bootstrap permits a CSP that blocks inline JavaScript.
!function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ?
          n.callMethod.apply(n, arguments) : n.queue.push(arguments)
      };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0';
      n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s)
    }(window, document, 'script',
      'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', '1044522663955773');
    fbq('track', 'PageView');

window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());

    gtag('config', 'G-15JFQX8YYM', { page_referrer: '', page_location: location.origin + location.pathname });

const googleTag = document.createElement('script');
googleTag.async = true;
googleTag.referrerPolicy = 'no-referrer';
googleTag.src = 'https://www.googletagmanager.com/gtag/js?id=G-15JFQX8YYM';
document.head.appendChild(googleTag);
