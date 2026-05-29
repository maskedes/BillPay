process.noDeprecation = true;
// Simple API route that redirects to the R2-hosted branding video.
// If you set process.env.BRANDING_VIDEO_URL to the uploaded video URL, this handler redirects to it.

export default function handler(req, res) {
  const url = process.env.BRANDING_VIDEO_URL;
  if (!url) {
    res.status(500).json({ error: 'BRANDING_VIDEO_URL not set on server' });
    return;
  }
  // Redirect to the R2 URL (302)
  res.writeHead(302, { Location: url });
  res.end();
}
