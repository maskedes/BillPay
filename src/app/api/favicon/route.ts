/**
 * /api/favicon — Generates the Lumina Pornz favicon as PNG entirely in code.
 *
 * No external image files needed — the silhouette and text are drawn
 * programmatically using the canvas-like Vercel OG approach.
 *
 * Query params:
 *   ?size=32   — output size (default 64, max 512)
 */

import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

/* ── SVG silhouette (matches LuminaLogo component exactly) ────── */
function buildSilhouetteSvg(scale: number): string {
  const w = 64 * scale;
  const h = 110 * scale;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 110" width="${w}" height="${h}">
      <g fill="#1a1a1a">
        <ellipse cx="34" cy="12.5" rx="9" ry="10.5"/>
        <path d="M25.5 7 C21 3, 16 6, 15 12 C14 18, 16 24, 20 27 C22 28.5, 24 27, 24.5 24 C25 20, 24 15, 25.5 11 Z"/>
        <path d="M30 22 L38 22 L39 28 L29 28 Z"/>
        <path d="M29 28 C26 34, 23 40, 20 48 L17 56 C15.5 60, 18 63, 22 64 L46 64 C50 63, 52 60, 50.5 56 L47 48 C44 40, 41 34, 38 28 Z"/>
        <path d="M20 48 L14 54 C11 58, 10 63, 12 67 L15 70 C17 71.5, 20 71, 21 68.5 L24 62 C25 58, 23 53, 21 50 Z"/>
        <path d="M47 48 L53 54 C56 58, 57 63, 55 67 L52 70 C50 71.5, 47 71, 46 68.5 L43 62 C42 58, 44 53, 46 50 Z"/>
        <path d="M20 56 C17 60, 15 64, 14 68 L13 74 C12.5 78, 15 80, 18 80 L50 80 C53 80, 55.5 78, 55 74 L54 68 C53 64, 51 60, 48 56 Z"/>
        <path d="M18 80 L12 84 C9 87, 7 91, 8 95 L10 98 C12 100, 15 100, 16.5 98 L18 94 C19 91, 18 88, 16.5 85 L15 82 Z"/>
        <path d="M50 80 L56 84 C59 87, 61 91, 60 95 L58 98 C56 100, 53 100, 51.5 98 L50 94 C49 91, 50 88, 51.5 85 L53 82 Z"/>
        <path d="M8 95 L4 98 C2.5 99, 2 102, 4 103.5 L12 105 C14.5 105, 16 103, 15.5 101 L13 99 L10 97 Z"/>
        <path d="M60 95 L64 98 C65.5 99, 66 102, 64 103.5 L56 105 C53.5 105, 52 103, 52.5 101 L55 99 L58 97 Z"/>
      </g>
    </svg>
  `;
}

/* ── Build a complete SVG favicon as a string ────────────────── */
function buildFaviconSvg(size: number): string {
  const r = size * 0.15;
  const silhouetteScale = size / 64;
  const silH = 110 * silhouetteScale;
  const silW = 64 * silhouetteScale;
  const silX = (size - silW) / 2;
  const silY = size * 0.01;

  const fontSizeL = size * 0.32;
  const textY = size * 0.96;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <!-- Background -->
  <rect width="${size}" height="${size}" rx="${r}" fill="#ffffff"/>

  <!-- Silhouette -->
  <svg x="${silX}" y="${silY}" width="${silW}" height="${silH}" viewBox="0 0 64 110">
    <g fill="#1a1a1a">
      <ellipse cx="34" cy="12.5" rx="9" ry="10.5"/>
      <path d="M25.5 7 C21 3, 16 6, 15 12 C14 18, 16 24, 20 27 C22 28.5, 24 27, 24.5 24 C25 20, 24 15, 25.5 11 Z"/>
      <path d="M30 22 L38 22 L39 28 L29 28 Z"/>
      <path d="M29 28 C26 34, 23 40, 20 48 L17 56 C15.5 60, 18 63, 22 64 L46 64 C50 63, 52 60, 50.5 56 L47 48 C44 40, 41 34, 38 28 Z"/>
      <path d="M20 48 L14 54 C11 58, 10 63, 12 67 L15 70 C17 71.5, 20 71, 21 68.5 L24 62 C25 58, 23 53, 21 50 Z"/>
      <path d="M47 48 L53 54 C56 58, 57 63, 55 67 L52 70 C50 71.5, 47 71, 46 68.5 L43 62 C42 58, 44 53, 46 50 Z"/>
      <path d="M17 56 C14 60, 12 65, 11 70 L10 76 C9.5 80, 12 82, 15 82 L53 82 C56 82, 58.5 80, 58 76 L57 70 C56 65, 54 60, 51 56 Z"/>
      <path d="M15 82 L10 88 C8 91, 7 95, 9 98 L13 101 C15.5 102.5, 18 101, 18.5 98 L20 92 C20.5 88, 19 85, 17 83 L16 82 Z"/>
      <path d="M46 82 L52 87 C56 90, 60 94, 62 99 L63 104 C63.5 108, 61 110, 58 110 L52 108 C49 106, 48 102, 48.5 98 L49 92 C49.5 88, 48 85, 46 83 Z"/>
      <path d="M9 98 L5 101 C3.5 102, 3 105, 5 106.5 L13 108 C15.5 108, 17 106, 16.5 104 L14 101 L11 99 Z"/>
      <path d="M58 110 L63 113 C65 114.5, 65 118, 63 119.5 L55 121 C52 121, 51 119, 51.5 116.5 L53 113 L55 111 Z"/>
    </g>
  </svg>

  <!-- "L" initial in red -->
  <text
    x="${size / 2}"
    y="${textY}"
    text-anchor="middle"
    font-family="Arial Black, Arial, sans-serif"
    font-weight="900"
    font-size="${fontSizeL}"
    fill="#E63946"
  >L</text>
</svg>`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const size = Math.min(Math.max(Number(searchParams.get('size')) || 128, 16), 1024);

  const svg = buildFaviconSvg(size);

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
