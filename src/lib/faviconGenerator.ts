/**
 * FaviconGenerator — Creates the Lumina Pornz favicon entirely in code.
 *
 * Uses an offscreen <canvas> to render the silhouette + text,
 * then sets it as the document's favicon via a data-URI.
 *
 * Usage:
 *   import { generateFavicon } from '@/lib/faviconGenerator';
 *   generateFavicon();          // call once on mount
 */

/* ── SVG path for the silhouette (same as LuminaLogo component) ── */
const SILHOUETTE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 110" width="64" height="110">
  <g fill="#1a1a1a">
    <!-- Head -->
    <ellipse cx="34" cy="12.5" rx="9" ry="10.5"/>
    <!-- Ponytail -->
    <path d="M25.5 7 C21 3, 16 6, 15 12 C14 18, 16 24, 20 27 C22 28.5, 24 27, 24.5 24 C25 20, 24 15, 25.5 11 Z"/>
    <!-- Neck -->
    <path d="M30 22 L38 22 L39 28 L29 28 Z"/>
    <!-- Torso -->
    <path d="M29 28 C26 34, 23 40, 20 48 L17 56 C15.5 60, 18 63, 22 64 L46 64 C50 63, 52 60, 50.5 56 L47 48 C44 40, 41 34, 38 28 Z"/>
    <!-- Left arm -->
    <path d="M20 48 L14 54 C11 58, 10 63, 12 67 L15 70 C17 71.5, 20 71, 21 68.5 L24 62 C25 58, 23 53, 21 50 Z"/>
    <!-- Right arm -->
    <path d="M47 48 L53 54 C56 58, 57 63, 55 67 L52 70 C50 71.5, 47 71, 46 68.5 L43 62 C42 58, 44 53, 46 50 Z"/>
    <!-- Hips -->
    <path d="M20 56 C17 60, 15 64, 14 68 L13 74 C12.5 78, 15 80, 18 80 L50 80 C53 80, 55.5 78, 55 74 L54 68 C53 64, 51 60, 48 56 Z"/>
    <!-- Left leg -->
    <path d="M18 80 L12 84 C9 87, 7 91, 8 95 L10 98 C12 100, 15 100, 16.5 98 L18 94 C19 91, 18 88, 16.5 85 L15 82 Z"/>
    <!-- Right leg -->
    <path d="M50 80 L56 84 C59 87, 61 91, 60 95 L58 98 C56 100, 53 100, 51.5 98 L50 94 C49 91, 50 88, 51.5 85 L53 82 Z"/>
    <!-- Left foot -->
    <path d="M8 95 L4 98 C2.5 99, 2 102, 4 103.5 L12 105 C14.5 105, 16 103, 15.5 101 L13 99 L10 97 Z"/>
    <!-- Right foot -->
    <path d="M60 95 L64 98 C65.5 99, 66 102, 64 103.5 L56 105 C53.5 105, 52 103, 52.5 101 L55 99 L58 97 Z"/>
  </g>
</svg>
`;

/**
 * Converts an SVG string to an image element.
 */
function svgToImage(svgString: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  });
}

/**
 * Renders the full Lumina Pornz logo onto a canvas and
 * sets it as the page favicon.
 *
 * @param size  Canvas size in px (default 64, use 32 for small tabs)
 */
export async function generateFavicon(size = 128): Promise<void> {
  if (typeof document === 'undefined') return; // SSR guard

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  /* ── White background with subtle rounded corners ── */
  const radius = size * 0.15;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  /* ── Draw silhouette ── */
  const silhouetteImg = await svgToImage(SILHOUETTE_SVG);
  const iconScale = size * 0.55;          // how tall the figure should be
  const iconW = (silhouetteImg.width / silhouetteImg.height) * iconScale;
  const iconX = (size - iconW) / 2;
  const iconY = size * 0.01;
  ctx.drawImage(silhouetteImg, iconX, iconY, iconW, iconScale);

  /* ── Draw "L" initial in red (for tiny favicons) ── */
  ctx.fillStyle = '#E63946';
  ctx.font = `bold ${size * 0.32}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('L', size / 2, size * 0.98);

  /* ── Set favicon ── */
  const dataUrl = canvas.toDataURL('image/png');
  let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = dataUrl;
  link.type = 'image/png';
  link.sizes = `${size}x${size}`;
}

/**
 * Generates multiple favicon sizes for full browser support.
 */
export async function generateAllFavicons(): Promise<void> {
  await generateFavicon(128);  // standard
  await generateFavicon(64);   // small tab
  await generateFavicon(192);  // Apple touch icon
}
