process.noDeprecation = true;
// Checks reachability of the BRANDING_VIDEO_URL (server-side)
export default async function handler(req, res) {
  const url = process.env.BRANDING_VIDEO_URL;
  if (!url) {
    res.status(500).json({ ok: false, error: 'BRANDING_VIDEO_URL not configured' });
    return;
  }

  try {
    // Use server-side fetch to avoid browser CORS issues
    const resp = await fetch(url, { method: 'HEAD' });
    const ok = resp.ok;
    const contentType = resp.headers.get('content-type');
    const contentLength = resp.headers.get('content-length');

    res.status(ok ? 200 : 502).json({
      ok,
      status: resp.status,
      statusText: resp.statusText,
      contentType,
      contentLength,
      url
    });
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err), url });
  }
}
