'use client';

import { useState, useEffect } from 'react';
import Script from 'next/script';
import YandexMetrica from './YandexMetrica';

/**
 * Loads analytics scripts ONLY after the user clicks "Accept All".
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

      {/* Yandex Metrica (renders only when NEXT_PUBLIC_YANDEX_METRICA_ID is set) */}
      <YandexMetrica />
    </>
  );
}
