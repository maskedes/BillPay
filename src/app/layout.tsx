import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { Syne, DM_Sans } from 'next/font/google';

import dynamic from "next/dynamic";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import AdLogic from "@/components/ads/AdLogic";
import ConsentScripts from "@/components/ui/ConsentScripts";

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
  description: "Experience the next generation of high-performance video streaming with Lumina. Discover, stream, and connect with top creators worldwide.",
  applicationName: "Lumina Pornz",
  authors: [{ name: "Lumina Team" }],
  keywords: ["video streaming", "premium content", "billpay", "lumina", "creators"],
  other: {
    "RATING": "RTA-5042-1996-1400-1577-RTA",
  },
  verification: {
    google: "google7fd2a7d70091e49f.html",
    yandex: "0e14b3bdd52f78d7",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://lumina.qd.je",
    siteName: "Lumina",
    title: "Lumina Pornz | Premium porn videoz",
    description: "The premier platform for high-performance video streaming and creator monetization.",
    images: [{
      url: "/og-image.png", // Recommended 1200x630
      width: 1200,
      height: 630,
      alt: "Lumina Platform Preview",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumina Pornz | Premium porn videoz",
    description: "Next-gen video streaming for creators and enthusiasts.",
    images: ["/og-image.png"],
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
            <link rel="preconnect" href={supabaseUrl} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={supabaseUrl} />
            <link rel="preconnect" href="https://pub-6de60f78482f425fb30f09693438335d.r2.dev" crossOrigin="anonymous" />
            <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
            <link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="any" />
            <link rel="icon" type="image/png" sizes="32x32" href="/favicon.png" />
          </>
        )}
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
              "potentialAction": {
                "@type": "SearchAction",
                "target": "https://lumina.qd.je/search?q={search_term_string}",
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
        <ThemeProvider>
          <CookieConsent />
          <ConsentScripts />
          <AgeVerification />
          <AuthModal />
          <AdLogic />
          <h1 className="sr-only">Lumina Pornz - Premium Streaming & High-Performance Video Platform</h1>
          <main>{children}</main>
        </ThemeProvider>


      </body>
    </html>
  );
}
