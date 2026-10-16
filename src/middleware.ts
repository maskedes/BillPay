import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SOFT_404_QUERIES = ['4K', 'Threesome', 'Big Ass'];
const SOFT_404_CATEGORIES = ['Photos', 'Premium', 'Amateur'];

// ─── Lightweight per-instance rate limiting (abuse/bot first layer) ───
// Note: on serverless this store is per function instance, so it blunts
// naive floods and brute force rather than replacing an edge WAF.
// Vercel's edge network already absorbs volumetric DDoS automatically.
const WINDOW_MS = 60_000;
const LIMITS: Array<{ prefix: string; max: number }> = [
  { prefix: '/api/live', max: 120 }, // signalling polls frequently
  { prefix: '/api/', max: 60 },
  { prefix: '/login', max: 20 },
];

const hits = new Map<string, number[]>();

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const real = request.headers.get('x-real-ip');
  if (real) return real.trim();
  return 'unknown';
}

function isRateLimited(ip: string, pathname: string): { limited: boolean; retryAfter: number } {
  const rule = LIMITS.find((r) => pathname.startsWith(r.prefix));
  if (!rule) return { limited: false, retryAfter: 0 };

  const now = Date.now();
  const key = `${ip}:${rule.prefix}`;
  const windowStart = now - WINDOW_MS;
  const recent = (hits.get(key) || []).filter((t) => t > windowStart);

  if (recent.length >= rule.max) {
    const retryAfter = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
    return { limited: true, retryAfter: Math.max(retryAfter, 1) };
  }

  recent.push(now);
  // Prevent unbounded growth in long-lived instances.
  if (hits.size > 5000) hits.clear();
  hits.set(key, recent);
  return { limited: false, retryAfter: 0 };
}

export function middleware(request: NextRequest) {
  const { searchParams, pathname } = request.nextUrl;

  // Bot/abuse throttling for API and auth routes.
  if (pathname.startsWith('/api/') || pathname === '/login') {
    const { limited, retryAfter } = isRateLimited(clientIp(request), pathname);
    if (limited) {
      return new NextResponse('Too many requests — slow down.', {
        status: 429,
        headers: { 'Retry-After': String(retryAfter) },
      });
    }
  }

  // Only handle the root path with a query parameter
  if (pathname === '/') {
    const q = searchParams.get('q');
    const category = searchParams.get('category');

    if (q && SOFT_404_QUERIES.includes(decodeURIComponent(q))) {
      // Permanent redirect to the homepage
      return NextResponse.redirect(new URL('/', request.url), 301);
    }

    if (category && SOFT_404_CATEGORIES.includes(decodeURIComponent(category))) {
      // Permanent redirect to the homepage for low-quality category pages
      return NextResponse.redirect(new URL('/', request.url), 301);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/api/:path*', '/login'],
};
