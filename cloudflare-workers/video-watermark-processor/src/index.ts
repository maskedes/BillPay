/**
 * Video Watermark Processor Worker
 * 
 * Consumes video upload events from the R2 event queue, processes them
 * with FFmpeg to add a watermark, and updates Supabase with the watermarked URL.
 * 
 * Flow: R2 Upload → Queue → This Worker → FFmpeg (WASM) → Watermarked Video → Supabase
 */

import { createClient } from '@supabase/supabase-js';
import { getR2Client, downloadFromR2, uploadToR2 } from './r2-utils';
import { processVideoWithFFmpeg, transcodeRenditions } from './ffmpeg-processor';

interface R2EventNotification {
  account: string;
  bucket: string;
  events: Array<{
    event: 'object-create' | 'object-delete' | 'object-update';
    object: {
      key: string;
      size: number;
      etag: string;
      uploadTimestamp: string;
    };
    eventTime: string;
  }>;
}

interface VideoRecord {
  id: string;
  user_id: string;
  caption: string | null;
  video_url: string;
  status: string;
  type: string;
  created_at: string;
}

interface Env {
  R2_EVENT_QUEUE: Queue<R2EventNotification>;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  R2_ENDPOINT: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
  R2_PUBLIC_DOMAIN: string;
  WATERMARK_TEXT: string;
  INTERNAL_SECRET: string;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Shared per-video watermark processing function.
 * Used by both the HTTP handler (backfill / direct trigger) and the queue consumer.
 */
async function processSingleVideo(
  objectKey: string,
  env: Env,
  eventName?: string
): Promise<{ success: boolean; status: string; key: string; message?: string }> {
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const r2Client = getR2Client(env);

  console.log(`Processing video ${objectKey} (event: ${eventName || 'unknown'})`);

  try {
    // Only process video files under uploads/
    if (!objectKey.startsWith('uploads/')) {
      return { success: false, status: 'skipped', key: objectKey, message: 'Not under uploads/' };
    }

    // Skip system files and already-branded files
    if (objectKey.includes('uploads/system/') || objectKey.includes('branded_')) {
      return { success: false, status: 'skipped', key: objectKey, message: 'Already branded or system file' };
    }

    // Check if it's a video file
    const ext = objectKey.split('.').pop()?.toLowerCase() || '';
    const videoExtensions = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv', 'm4v', '3gp'];
    if (!videoExtensions.includes(ext)) {
      return { success: false, status: 'skipped', key: objectKey, message: 'Not a video file' };
    }

    // Extract owner_id from path: uploads/{userId}/...
    const parts = objectKey.split('/');
    if (parts.length < 3) {
      return { success: false, status: 'skipped', key: objectKey, message: 'Invalid path' };
    }
    const ownerId = parts[1];

    // Find the video record in Supabase by matching the objectKey in video_url
    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('*')
      .eq('user_id', ownerId)
      .ilike('video_url', `%${objectKey}`)
      .single();

    if (videoError || !video) {
      return { success: false, status: 'skipped', key: objectKey, message: `Video record not found: ${videoError?.message || 'no match'}` };
    }

    // Don't reprocess if already watermarked (watermarked videos are under uploads/branded_ prefix)
    if (video.status === 'completed' && video.video_url.includes('branded_')) {
      return { success: false, status: 'skipped', key: objectKey, message: 'Already watermarked' };
    }

    // Update status to processing
    await supabase
      .from('videos')
      .update({ status: 'processing' })
      .eq('id', video.id);

    // Download video from R2
    const videoBuffer = await downloadFromR2(r2Client, env.R2_BUCKET_NAME, objectKey);

    // Process with FFmpeg (add watermark)
    const watermarkText = env.WATERMARK_TEXT || 'LUMINA.QD.JE';
    const processedBuffer = await processVideoWithFFmpeg(videoBuffer, watermarkText, {
      videoId: video.id,
      username: 'user',
    });

    // Upload watermarked version to R2
    const watermarkedKey = objectKey.replace('uploads/', 'uploads/branded_');
    await uploadToR2(r2Client, env.R2_BUCKET_NAME, watermarkedKey, processedBuffer, 'video/mp4');

    const watermarkedUrl = `${env.R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${watermarkedKey}`;

    // Best-effort: also produce 480p/720p/1080p renditions so the player's
    // playback-quality setting can actually switch files. Failure here never
    // fails the video — it just falls back to the original rendition.
    let renditions: Record<string, string> | null = null;
    try {
      const outputs = await transcodeRenditions(videoBuffer, watermarkText);
      const publicBase = env.R2_PUBLIC_DOMAIN.replace(/\/$/, '');
      renditions = {};
      for (const out of outputs) {
        // uploads/system/... is explicitly skipped by the watermark worker and
        // the r2-manager edge function, so these files never re-enter the
        // processing pipeline or create feed rows.
        const key = `uploads/system/renditions/${video.id}/${out.height}.mp4`;
        await uploadToR2(r2Client, env.R2_BUCKET_NAME, key, out.data, 'video/mp4');
        renditions[String(out.height)] = `${publicBase}/${key}`;
      }
      console.log(`Generated renditions for video ${video.id}:`, Object.keys(renditions));
    } catch (rendErr) {
      console.warn(`Rendition generation failed for video ${video.id}:`, rendErr);
      renditions = null;
    }

    // Update database with watermarked URL
    const update: Record<string, unknown> = {
      video_url: watermarkedUrl,
      status: 'completed',
    };
    // Only touch the column when we actually produced something, so a
    // failed rendition run never wipes previously generated renditions.
    if (renditions && Object.keys(renditions).length > 0) {
      update.renditions = renditions;
    }
    let upd = await supabase
      .from('videos')
      .update(update)
      .eq('id', video.id);
    if (upd.error && 'renditions' in update) {
      // Migration not applied yet (unknown column) — still complete the video.
      console.warn('renditions update failed, retrying without column:', upd.error.message);
      delete update.renditions;
      upd = await supabase
        .from('videos')
        .update(update)
        .eq('id', video.id);
    }
    if (upd.error) {
      console.warn('Video completion update failed:', upd.error.message);
    }

    console.log(`Successfully watermarked video: ${video.id}`);
    return { success: true, status: 'completed', key: objectKey };
  } catch (err: any) {
    console.error('Error processing video:', err);
    // Mark video as failed if we can find it
    try {
      if (objectKey.startsWith('uploads/')) {
        const parts = objectKey.split('/');
        if (parts.length >= 3) {
          const ownerId = parts[1];
          const { data: video } = await supabase
            .from('videos')
            .select('id')
            .eq('user_id', ownerId)
            .ilike('video_url', `%${objectKey}`)
            .single();
          if (video) {
            await supabase
              .from('videos')
              .update({ status: 'failed' })
              .eq('id', video.id);
          }
        }
      }
    } catch (updateError) {
      console.error('Could not update video status to failed:', updateError);
    }
    return { success: false, status: 'failed', key: objectKey, message: err.message || 'Processing error' };
  }
}

export default {
  /**
   * HTTP request handler
   * Handles test requests and other HTTP calls
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response('ok', { status: 200, headers: corsHeaders });
    }

    try {
      const body = await request.json().catch(() => ({}));
      
      // Test endpoint
      if (body.test === true) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            message: 'Video watermark processor is running',
            env: {
              hasSupabaseUrl: !!env.SUPABASE_URL,
              hasSupabaseKey: !!env.SUPABASE_SERVICE_ROLE_KEY,
              hasR2AccessKey: !!env.R2_ACCESS_KEY_ID,
              hasR2Secret: !!env.R2_SECRET_ACCESS_KEY,
              r2Bucket: env.R2_BUCKET_NAME,
              watermarkText: env.WATERMARK_TEXT,
            },
            timestamp: new Date().toISOString(),
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Health check endpoint
      if (request.url.includes('/health')) {
        return new Response(
          JSON.stringify({ status: 'healthy', timestamp: new Date().toISOString() }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Process video event
      const { objectKey, event } = body;
      if (objectKey) {
        // This is a video processing request from r2-event-consumer
        // Process it asynchronously via the shared processing function
        const result = await processSingleVideo(objectKey, env, event);
        return new Response(
          JSON.stringify(result),
          { status: result.success ? 202 : 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Invalid request. Use ?test=true or provide objectKey' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (err) {
      console.error('Error handling request:', err);
      return new Response(
        JSON.stringify({ error: err.message || 'Internal server error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  },

  /**
   * Queue consumer handler
   * Processes video upload events from the R2 event queue
   */
  async queue(batch: MessageBatch<R2EventNotification>, env: Env): Promise<void> {
    console.log(`Received batch of ${batch.messages.length} R2 events for watermark processing`);

    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
    const r2Client = getR2Client(env);

    const results = {
      total: batch.messages.length,
      processed: 0,
      skipped: 0,
      failed: 0,
    };

    for (const msg of batch.messages) {
      try {
        const notification = msg.body;

        for (const event of notification.events) {
          const objectKey = event.object.key;
          const result = await processSingleVideo(objectKey, env, event.event);

          if (result.success) {
            results.processed++;
          } else if (result.status === 'skipped') {
            results.skipped++;
          } else {
            results.failed++;
          }
        }
      } catch (err) {
        console.error('Error processing message:', err);
        results.failed++;
      }
    }

    console.log(`Watermark processing complete: ${results.processed} processed, ${results.skipped} skipped, ${results.failed} failed`);
  },
};
