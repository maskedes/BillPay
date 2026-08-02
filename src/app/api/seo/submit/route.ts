import { NextRequest, NextResponse } from 'next/server';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://lumina.qd.je';
const INDEXNOW_KEY = process.env.INDEXNOW_KEY;
const BING_ROOT = 'https://www.bing.com/ping?sitemap=';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

async function submitBing(sitemapUrl: string) {
  const res = await fetch(`${BING_ROOT}${encodeURIComponent(sitemapUrl)}`);
  return { status: res.status, ok: res.ok };
}

async function submitIndexNow(urls: string[]) {
  if (!INDEXNOW_KEY) {
    return { ok: false, message: 'INDEXNOW_KEY missing' };
  }

  const body = {
    host: new URL(SITE_URL).host,
    key: INDEXNOW_KEY,
    urlList: urls.slice(0, 100),
  };

  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  return { status: res.status, ok: res.ok };
}

async function handleSubmit(urls: string[]) {
  const sitemapUrl = `${SITE_URL.replace(/\/$/, '')}/sitemap.xml`;
  const bing = await submitBing(sitemapUrl);
  const indexNow = await submitIndexNow(urls);

  return {
    success: bing.ok || indexNow.ok,
    sitemapUrl,
    bing,
    indexNow,
  };
}

function readUrls(request: NextRequest): string[] {
  const headerUrls = request.headers
    .get('x-new-urls')
    ?.split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (headerUrls && headerUrls.length) {
    return headerUrls;
  }

  return [SITE_URL];
}

export async function GET() {
  return NextResponse.json(await handleSubmit([SITE_URL]));
}

export async function POST(request: NextRequest) {
  const defaultUrls = readUrls(request);
  let bodyUrls: string[] = [];

  try {
    const body = await request.json();
    if (Array.isArray(body?.urls)) {
      bodyUrls = body.urls.map((url: unknown) => String(url).trim()).filter(Boolean);
    }
  } catch {
    // ignore invalid JSON and fall back to headers or default
  }

  const urls = bodyUrls.length ? bodyUrls : defaultUrls;
  return NextResponse.json(await handleSubmit(urls));
}
