import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { Syne, DM_Sans } from 'next/font/google';

import dynamic from "next/dynamic";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import ConsentScripts from "@/components/ui/ConsentScripts";
import { Analytics } from '@vercel/analytics/next';

const AgeVerification = dynamic(() => import("@/components/ui/AgeVerification"), {
  ssr: false,
});

const CookieConsent = dynamic(() => import("@/components/ui/CookieConsent"), {
  ssr: false,
});

const AuthModal = dynamic(() => import("@/components/ui/AuthModal"), {
  ssr: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://lumina.qd.je'),
  title: {
    default: "Lumina Pornz | Premium porn videoz",
    template: "%s | Lumina Pornz"
  },
  description: "Stream premium adult videos in 4K on Lumina Pornz — fast, ad-light porn streaming with live shows, creator uploads and HD playback. New videos daily.",
  applicationName: "Lumina Pornz",
  authors: [{ name: "Lumina Team" }],
  keywords: [
    "porn videos", "free porn", "adult streaming", "4K porn videos",
    "hd sex videos", "live cam shows", "porn streaming site",
    "adult video platform", "creator studio", "lumina pornz",
  ],
  other: {
    "RATING": "RTA-5042-1996-1400-1577-RTA",
  },
  verification: {
    // File-based verification is served from /public (google*.html).
    // A token-based meta is set explicitly in <head> below.
    yandex: "8b98ce55a558769a",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://lumina.qd.je",
    siteName: "Lumina Pornz",
    title: "Lumina Pornz | Premium porn videoz",
    description: "Stream premium adult videos in 4K, watch live shows and discover new creators on Lumina Pornz.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumina Pornz | Premium porn videoz",
    description: "Stream premium adult videos in 4K and watch live shows on Lumina Pornz.",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png", sizes: "32x32" }
    ],
    apple: "/favicon.svg",
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FDF2E9" },
    { media: "(prefers-color-scheme: dark)", color: "#050505" },
  ],
};

const syne = Syne({ subsets: ['latin'], weight: ['400', '600', '700', '800'], variable: '--font-syne', display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['300', '400', '500', '600'], variable: '--font-dm', display: 'swap' });


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

  return (
    <html lang="en">
      <head>
        <meta name="google-site-verification" content="P3HEIVpIfOjyuvny3l6sDw-_Xx6VHWX4TlWLVHOacuo" />
        {supabaseUrl && (
          <>
            <link rel="preconnect" href="https://pub-6de60f78482f425fb30f09693438335d.r2.dev" crossOrigin="anonymous" />
            <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
            <link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="any" />
            <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png" />
          </>
        )}
        {/* PopAds popunder — only ad network */}
        <script
          type="text/javascript"
          data-cfasync="false"
          dangerouslySetInnerHTML={{
            __html: `/*<![CDATA[/* */
(function(){var q=window,x="a19a8893eda3ffe2bdb892fe8972567b",e=[["siteId",971+188*160+5284851],["minBid",0],["popundersPerIP","0"],["delayBetween",0],["default",false],["defaultPerDay",0],["topmostLayer","auto"]],a=["d3d3LnByZW1pdW12ZXJ0aXNpbmcuY29tL2VxYXRlL2dpRy9kSmNyb3AubWluLmpz","ZDJqMDQyY2oxNDIxd2kuY2xvdWRmcm9udC5uZXQvYmFtYXpldWkubWluLmpz"],n=-1,u,i,g=function(){clearTimeout(i);n++;if(a[n]&&!(1812177362000<(new Date).getTime()&&1<n)){u=q.document.createElement("script");u.type="text/javascript";u.async=!0;var z=q.document.getElementsByTagName("script")[0];u.src="https://"+atob(a[n]);u.crossOrigin="anonymous";u.onerror=g;u.onload=function(){clearTimeout(i);q[x.slice(0,16)+x.slice(0,16)]||g()};i=setTimeout(g,5E3);z.parentNode.insertBefore(u,z)}};if(!q[x]){try{Object.freeze(q[x]=e)}catch(e){}g()}})();
/*]]>/* */`
          }}
        />
        {/* Cloudflare Turnstile (Supabase Auth CAPTCHA protection) */}
        <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      </head>
      <body className={`${syne.variable} ${dmSans.variable}`}>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "Lumina Pornz",
              "url": "https://lumina.qd.je",
              "description": "Premium adult video streaming platform with 4K videos, live shows and creator uploads.",
              "potentialAction": {
                "@type": "SearchAction",
                "target": {
                  "@type": "EntryPoint",
                  "urlTemplate": "https://lumina.qd.je/?q={search_term_string}"
                },
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "name": "Lumina Pornz",
              "url": "https://lumina.qd.je",
              "logo": "https://lumina.qd.je/logo.png",
              "sameAs": [],
              "contactPoint": {
                "@type": "ContactPoint",
                "contactType": "customer support",
                "email": "support@lumina.qd.je"
              }
            })
          }}
        />
        <ThemeProvider>
          <CookieConsent />
          <ConsentScripts />
          <AgeVerification />
          <AuthModal />
          <main>{children}</main>
        </ThemeProvider>
        <Analytics />

      </body>
    </html>
  );
}
