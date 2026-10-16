'use client';

import Script from 'next/script';

/**
 * Yandex Metrica counter tag.
 * Renders nothing until NEXT_PUBLIC_YANDEX_METRICA_ID is set.
 * Loaded only after cookie consent (used inside ConsentScripts).
 * Create the counter at https://metrica.yandex.com/ when it's back online,
 * then set the env var in Vercel and redeploy.
 */
const METRICA_ID = process.env.NEXT_PUBLIC_YANDEX_METRICA_ID;

export default function YandexMetrica() {
  if (!METRICA_ID) return null;

  return (
    <>
      <Script
        id="yandex-metrica"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${JSON.stringify(
            METRICA_ID
          )},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});`,
        }}
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div>
          <img
            src={`https://mc.yandex.ru/watch/${METRICA_ID}`}
            style={{ position: 'absolute', left: '-9999px' }}
            alt=""
            width={1}
            height={1}
          />
        </div>
      </noscript>
    </>
  );
}
