'use client';

import { useState, useEffect } from 'react';
import Script from 'next/script';

/**
 * Loads analytics and ad scripts ONLY after the user clicks "Accept All".
 * GDPR/ePrivacy compliant: no tracking scripts fire before consent.
 */
export default function ConsentScripts() {
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('cookie-consent');
    if (stored === 'accepted') {
      setConsented(true);
    }

    // Listen for consent changes from CookieConsent banner
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail === 'accepted') setConsented(true);
      if (detail === 'essential') setConsented(false);
    };
    window.addEventListener('cookie-consent-change', handler as EventListener);
    return () => window.removeEventListener('cookie-consent-change', handler as EventListener);
  }, []);

  if (!consented) return null;

  return (
    <>
      {/* Ahrefs Analytics */}
      <Script
        src="https://analytics.ahrefs.com/analytics.js"
        data-key="veInkisBTXod+sttF23lIw"
        strategy="afterInteractive"
      />

      {/* Ad Scripts — gated by NEXT_PUBLIC_ENABLE_ADS env var */}
      {process.env.NEXT_PUBLIC_ENABLE_ADS === 'true' && (
        <>
          <Script id="infolinks-config" strategy="afterInteractive">
            {`var infolinks_pid = 3444969; var infolinks_wsid = 0;`}
          </Script>
          <Script
            src="//resources.infolinks.com/js/infolinks_main.js"
            strategy="afterInteractive"
          />
          <Script
            src="https://pl29185268.profitablecpmratenetwork.com/56/bd/69/56bd69e03fc86acd4820109870955fe0.js"
            strategy="afterInteractive"
          />
          <Script
            src="https://pl29185269.profitablecpmratenetwork.com/fbe802a2ed4e372bc0c6e50d3747b233/invoke.js"
            strategy="afterInteractive"
          />
          <Script
            src="https://www.profitablecpmratenetwork.com/wikuukbajm?key=5165e08d7f20581abc3556c62d6fc96d"
            strategy="afterInteractive"
          />
        </>
      )}
    </>
  );
}
