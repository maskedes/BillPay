"use client";

import { useEffect, useRef, useState } from 'react';

/**
 * Cloudflare Turnstile widget (Supabase Auth CAPTCHA).
 * Renders only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured;
 * otherwise it automatically renders hidden so the form still works.
 */
export default function TurnstileCaptcha({ onToken }: { onToken: (token: string | null) => void }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
  const ref = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!siteKey || rendered) return;

    const render = () => {
      const el = ref.current;
      const ts = (window as unknown as { turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => void } }).turnstile;
      if (!el || !ts) return false;
      ts.render(el, {
        sitekey: siteKey,
        callback: (token: string) => onToken(token),
        'expired-callback': () => onToken(null),
        'error-callback': () => onToken(null),
        theme: 'dark',
      });
      setRendered(true);
      return true;
    };

    // Wait for the Turnstile script to load, then render.
    render();
    const timer = setInterval(() => {
      if (render()) clearInterval(timer);
    }, 400);

    return () => clearInterval(timer);
  }, [siteKey, rendered, onToken]);

  if (!siteKey) return null;

  return <div ref={ref} className="cf-turnstile" style={{ margin: '12px 0' }} />;
}
