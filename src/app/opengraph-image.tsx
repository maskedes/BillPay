import { ImageResponse } from 'next/og';

// File-based Open Graph image for the Lumina Pornz app.
// Next.js automatically injects this into every page's og:image / twitter:image
// unless a page overrides `openGraph.images` (e.g. video thumbnails).
export const runtime = 'edge';
export const alt = 'Lumina Pornz — Premium Porn Videos & 4K Adult Streaming';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0b0b12',
          backgroundImage:
            'radial-gradient(circle at 22% 18%, rgba(230,52,97,0.85) 0%, rgba(11,11,18,0) 45%), radial-gradient(circle at 82% 88%, rgba(109,40,217,0.85) 0%, rgba(11,11,18,0) 45%)',
          color: '#ffffff',
          padding: '72px',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 104,
            fontWeight: 800,
            letterSpacing: '-2px',
          }}
        >
          Lumina<span style={{ color: '#e63461' }}>Pornz</span>
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 28,
            fontSize: 42,
            color: '#eaeaF4',
            textAlign: 'center',
          }}
        >
          Premium Porn Videos &amp; 4K Adult Streaming
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 44,
            fontSize: 26,
            color: '#b9b9cc',
          }}
        >
          lumina.qd.je &nbsp;·&nbsp; New videos daily &nbsp;·&nbsp; 18+
        </div>
      </div>
    ),
    { ...size }
  );
}
