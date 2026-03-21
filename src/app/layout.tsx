import type { Metadata } from "next";
import "@/styles/globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import AgeVerification from "@/components/ui/AgeVerification";
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: "Lumina | Premium Video Streaming",
  description: "Experience the next generation of high-performance video streaming with Lumina.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>
          <AgeVerification />
          <main>{children}</main>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
