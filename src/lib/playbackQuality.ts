// Shared video playback quality preference (persisted in localStorage).

export const VIDEO_QUALITY_STORAGE_KEY = 'video-quality';
export const VIDEO_QUALITY_CHANGED_EVENT = 'video-quality-changed';

export type VideoQuality = 'auto' | '480' | '720' | '1080';

export const VIDEO_QUALITY_OPTIONS: { value: VideoQuality; label: string; hint: string }[] = [
  { value: 'auto', label: 'Auto', hint: 'Adjusts to your connection.' },
  { value: '480', label: '480p', hint: 'Saves data.' },
  { value: '720', label: '720p', hint: 'Balanced HD.' },
  { value: '1080', label: '1080p', hint: 'Best quality.' },
];

export type RenditionQuality = '480' | '720' | '1080';

/** Pre-transcoded file URLs stored on the `videos.renditions` JSONB column. */
export type VideoRenditions = Partial<Record<RenditionQuality, string>> | null;

export function isVideoQuality(value: unknown): value is VideoQuality {
  return value === 'auto' || value === '480' || value === '720' || value === '1080';
}

/**
 * Resolve the progressive file to play for the preferred quality.
 * - "auto" (or no renditions) → the original source.
 * - Otherwise: highest rendition at or below the target height, falling back
 *   to the smallest available rendition (never upscales beyond what exists),
 *   then back to the original source.
 */
export function pickRenditionSrc(
  originalSrc: string,
  renditions: VideoRenditions | undefined,
  preferred: VideoQuality = getPreferredQuality()
): string {
  if (!renditions || preferred === 'auto') return originalSrc;

  const target = Number(preferred);
  let best: string | null = null;
  let bestHeight = -Infinity;
  let smallest: string | null = null;
  let smallestHeight = Infinity;

  (['480', '720', '1080'] as const).forEach((key) => {
    const url = renditions[key];
    if (!url) return;
    const height = Number(key);
    if (height <= target && height > bestHeight) {
      bestHeight = height;
      best = url;
    }
    if (height < smallestHeight) {
      smallestHeight = height;
      smallest = url;
    }
  });

  return best ?? smallest ?? originalSrc;
}

export function getPreferredQuality(): VideoQuality {
  if (typeof window === 'undefined') return 'auto';
  const raw = window.localStorage.getItem(VIDEO_QUALITY_STORAGE_KEY);
  return isVideoQuality(raw) ? raw : 'auto';
}

export function setPreferredQuality(quality: VideoQuality): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(VIDEO_QUALITY_STORAGE_KEY, quality);
  window.dispatchEvent(
    new CustomEvent(VIDEO_QUALITY_CHANGED_EVENT, { detail: quality })
  );
}

export function subscribeToPreferredQuality(
  callback: (quality: VideoQuality) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent).detail;
    callback(isVideoQuality(detail) ? detail : getPreferredQuality());
  };
  window.addEventListener(VIDEO_QUALITY_CHANGED_EVENT, handler);
  return () => window.removeEventListener(VIDEO_QUALITY_CHANGED_EVENT, handler);
}

/**
 * Pick the HLS level index matching the preferred height.
 * Returns -1 for "auto" (adaptive bitrate) or when no usable level exists.
 * Strategy: highest level at or below the target height, otherwise the
 * smallest available level (never upscales beyond what's encoded).
 */
export function pickHlsLevelIndex(
  levels: { height?: number }[],
  preferred: VideoQuality
): number {
  if (preferred === 'auto' || levels.length === 0) return -1;

  const target = Number(preferred);
  let bestIndex = -1;
  let bestHeight = -Infinity;

  levels.forEach((level, index) => {
    const height = level.height ?? 0;
    if (!height) return;
    if (height <= target && height > bestHeight) {
      bestHeight = height;
      bestIndex = index;
    }
  });

  if (bestIndex !== -1) return bestIndex;

  // No level fits under the target: use the smallest one available.
  let smallestIndex = -1;
  let smallestHeight = Infinity;
  levels.forEach((level, index) => {
    const height = level.height ?? 0;
    if (height && height < smallestHeight) {
      smallestHeight = height;
      smallestIndex = index;
    }
  });
  return smallestIndex;
}
