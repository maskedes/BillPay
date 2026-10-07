/**
 * FFmpeg Video Processor for Cloudflare Workers
 * 
 * Uses FFmpeg WASM (@ffmpeg/ffmpeg) to add watermarks to videos.
 * This runs entirely in the Cloudflare Worker environment.
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

// Cache the FFmpeg instance across invocations
let ffmpegInstance: FFmpeg | null = null;

/**
 * Get or create a cached FFmpeg instance
 */
async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance) {
    return ffmpegInstance;
  }

  const ffmpeg = new FFmpeg();
  
  // Load the core WASM from CDN
  // Using a specific version for stability
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  
  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

/**
 * Process video with FFmpeg to add a watermark at the end of the video
 */
export async function processVideoWithFFmpeg(
  videoBuffer: ArrayBuffer | Uint8Array,
  watermarkText: string,
  metadata: { videoId: string; username: string }
): Promise<ArrayBuffer> {
  console.log(`Processing video ${metadata.videoId} with watermark: "${watermarkText}"`);
  console.log(`Username: ${metadata.username}`);
  
  // Get or create FFmpeg instance
  const ffmpeg = await getFFmpeg();
  
  // Write input file to virtual filesystem
  const inputData = videoBuffer instanceof ArrayBuffer 
    ? new Uint8Array(videoBuffer)
    : videoBuffer;
  
  await ffmpeg.writeFile('input.mp4', inputData);
  
  // FFmpeg command: add watermark in the last 3 seconds
  // Draw text centered, light white, semi-transparent background
  const filter = `drawtext=text='${watermarkText}':fontsize=48:fontcolor=white@0.8:fontweight=bold:borderw=2:bordercolor=black@0.3:box=1:boxcolor=black@0.2:boxborderw=6:x=(w-text_w)/2:y=(h-text_h)/2:enable=between(t,tduration-3,tduration)`;
  
  // Run FFmpeg
  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', filter,
    '-c:a', 'copy',
    '-movflags', '+faststart',
    'output.mp4'
  ]);
  
  // Read output file
  const outputData = await ffmpeg.readFile('output.mp4');
  
  // Clean up virtual filesystem
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.mp4');
  
  // Return as ArrayBuffer
  return outputData.buffer;
}

/**
 * Get the file extension from a filename
 */
export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}
/**
 * Check if a file is a video based on its extension
 */
export function isVideoFile(filename: string): boolean {
  const videoExtensions = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv', 'm4v', '3gp'];
  const ext = getFileExtension(filename);
  return videoExtensions.includes(ext);
}

export interface RenditionResult {
  height: 480 | 720 | 1080;
  data: Uint8Array;
}

/**
 * Transcode a video into 480p/720p/1080p progressive mp4 renditions for the
 * player's playback-quality setting. Each rendition carries the same
 * end-card watermark as the branded video.
 *
 * - Never upscales: every branch is scaled to `min(target, source height)`.
 * - All outputs come from a single FFmpeg run via filter_complex.
 * - Callers must treat this as best-effort: a failure here must never
 *   invalidate the already-completed branded upload.
 */
export async function transcodeRenditions(
  videoBuffer: ArrayBuffer | Uint8Array,
  watermarkText: string
): Promise<RenditionResult[]> {
  const qualities: Array<{ height: 480 | 720 | 1080; crf: string }> = [
    { height: 480, crf: '28' },
    { height: 720, crf: '26' },
    { height: 1080, crf: '24' },
  ];

  // Load shared FFmpeg instance
  const ffmpeg = await getFFmpeg();

  const inputData = videoBuffer instanceof ArrayBuffer
    ? new Uint8Array(videoBuffer)
    : videoBuffer;

  const inputName = `input-renditions-${Date.now()}.mp4`;
  const outputNames = qualities.map((q) => `out-renditions-${q.height}-${Date.now()}.mp4`);

  try {
    console.log('Starting rendition transcode:', {
      inputSize: inputData.length,
      qualities: qualities.map((q) => q.height),
    });

    await ffmpeg.writeFile(inputName, inputData);

    // Watermark (same end-card filter as the branded video)
    const watermarkFilter = `,drawtext=text='${watermarkText}':fontsize=48:fontcolor=white@0.8:fontweight=bold:borderw=2:bordercolor=black@0.3:box=1:boxcolor=black@0.2:boxborderw=6:x=(w-text_w)/2:y=(h-text_h)/2:enable=between(t,tduration-3,tduration)`;

    // Single run: [0:v] is split once per quality, each branch scaled to
    // min(target, source height), watermarked and encoded to its own output.
    const splitLabels = qualities.map((_, i) => `[s${i}]`).join('');
    const branches = qualities
      .map(
        (q, i) =>
          `[s${i}]scale=-2:min(${q.height}\\,ih)${watermarkFilter}[v${i}]`
      )
      .join(';');
    const filterComplex =
      `[0:v]split=${qualities.length}${splitLabels};${branches}`;

    // Single FFmpeg run: split source, scale per quality, watermark, encode N outputs
    const args: string[] = ['-i', inputName, '-filter_complex', filterComplex];
    qualities.forEach((q, i) => {
      args.push(
        '-map', `[v${i}]`,
        '-map', '0:a?',
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', q.crf,
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        outputNames[i]
      );
    });

    await ffmpeg.exec(args);

    // Read back each produced file
    const results: RenditionResult[] = [];
    for (let i = 0; i < qualities.length; i++) {
      try {
        const outputData = await ffmpeg.readFile(outputNames[i]);
        const bytes =
          outputData instanceof Uint8Array
            ? outputData
            : new TextEncoder().encode(String(outputData));
        if (bytes.length > 0) {
          results.push({ height: qualities[i].height, data: bytes });
        }
      } catch (err) {
        // A missing output for one quality is not fatal — the others still ship.
        console.warn(`Rendition ${qualities[i].height} missing after exec:`, err);
      }
    }

    if (results.length === 0) {
      throw new Error('FFmpeg produced no rendition outputs');
    }

    console.log('Rendition transcode completed:', {
      outputs: results.map((r) => ({ height: r.height, size: r.data.length })),
    });

    return results;
  } catch (error) {
    console.error('Rendition transcode error:', error);
    throw error;
  } finally {
    // Best-effort cleanup of the virtual filesystem
    await ffmpeg.deleteFile(inputName).catch(() => {});
    for (const name of outputNames) {
      await ffmpeg.deleteFile(name).catch(() => {});
    }
  }
}
