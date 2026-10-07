/**
 * R2 Event Consumer Worker
 * 
 * Consumes R2 bucket event notifications from a Cloudflare Queue
 * and forwards them to the Supabase r2-manager Edge Function for
 * automatic database synchronization.
 * 
 * Flow: R2 Bucket -> Event Notification -> Queue -> This Worker -> r2-manager Edge Function -> DB
 */

interface R2EventNotification {
  account: string;
  bucket: string;
  events: Array<{
    event: "object-create" | "object-delete" | "object-update";
    object: {
      key: string;
      size: number;
      etag: string;
      uploadTimestamp: string;
    };
    eventTime: string;
  }>;
}

interface Env {
  /** Cloudflare Queue binding that receives R2 event notifications */
  R2_EVENT_QUEUE: Queue<R2EventNotification>;
  
  /** Supabase Edge Function URL for r2-manager */
  SUPABASE_R2_MANAGER_URL: string;
  
  /** Internal secret for authenticating with r2-manager */
  INTERNAL_SECRET: string;
  
  /** Video watermark processor URL */
  WATERMARK_PROCESSOR_URL: string;
}

export default {
  /**
   * Queue consumer handler
   * Receives batches of messages from the R2 event notification queue
   */
  async queue(batch: MessageBatch<R2EventNotification>, env: Env): Promise<void> {
    console.log(`Received batch of ${batch.messages.length} R2 events`);

    const results = {
      total: batch.messages.length,
      forwarded: 0,
      skipped: 0,
      failed: 0,
    };

    for (const msg of batch.messages) {
      try {
        const notification = msg.body;

        for (const event of notification.events) {
          const objectKey = event.object.key;

          // Skip non-upload paths and system files
          if (!objectKey.startsWith("uploads/")) {
            results.skipped++;
            continue;
          }
          if (objectKey.includes("uploads/system/") || objectKey.includes("branded_")) {
            results.skipped++;
            continue;
          }

          // Skip image files (jpg, jpeg, png, webp, gif)
          const ext = objectKey.split(".").pop()?.toLowerCase() || "";
          if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) {
            results.skipped++;
            continue;
          }

          // Map R2 event types to our internal event types
          let eventType: string;
          switch (event.event) {
            case "object-create":
              eventType = "object-create";
              break;
            case "object-update":
              eventType = "object-update";
              break;
            case "object-delete":
              eventType = "object-delete";
              break;
            default:
              results.skipped++;
              continue;
          }

          // Forward to Supabase r2-manager Edge Function
          const response = await fetch(env.SUPABASE_R2_MANAGER_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${env.INTERNAL_SECRET}`,
            },
            body: JSON.stringify({
              action: "r2-event",
              eventType,
              objectKey,
              objectSize: event.object.size,
              etag: event.object.etag,
              internalSecret: env.INTERNAL_SECRET,
            }),
          });

          if (!response.ok) {
            const errBody = await response.text();
            console.error(`Failed to forward event for ${objectKey}: ${response.status} ${errBody}`);
            
            // Retry on server errors (5xx)
            if (response.status >= 500) {
              msg.retry();
              results.failed++;
              continue;
            }
          }

          // Forward video files to the watermark processor
          const videoExts = ["mp4", "mov", "webm", "avi", "mkv"];
          if (videoExts.includes(ext) && eventType === "object-create") {
            try {
              const wmResponse = await fetch(env.WATERMARK_PROCESSOR_URL, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${env.INTERNAL_SECRET}`,
                },
                body: JSON.stringify({
                  objectKey,
                  event: eventType,
                  internalSecret: env.INTERNAL_SECRET,
                }),
              });

              if (!wmResponse.ok) {
                console.error(`Failed to forward video ${objectKey} to watermark processor: ${wmResponse.status}`);
                // Don't retry the whole batch for watermark failures - just log
              } else {
                console.log(`Forwarded video ${objectKey} to watermark processor`);
              }
            } catch (wmErr) {
              console.error(`Error forwarding video ${objectKey} to watermark processor: ${wmErr}`);
              // Log only - don't block DB sync for watermark issues
            }
          }

          results.forwarded++;
        }

        // Acknowledge the message (remove from queue)
        msg.ack();
      } catch (err) {
        console.error(`Error processing message: ${err}`);
        results.failed++;
        // Don't ack - will be retried
      }
    }

    console.log(`R2 event batch complete: ${JSON.stringify(results)}`);
  },
};
