/**
 * Server-side Cloudflare Stream Live helpers.
 *
 * Cloudflare Stream Live lets a browser publish via WebRTC (WHIP) and viewers
 * tune in via HLS. The host's browser uploads ONCE to Cloudflare's edge, which
 * then fans the stream out to unlimited viewers — unlike the old PeerJS P2P
 * setup where every viewer connected straight to the host's internet.
 *
 * Required env vars (see .env.local):
 *   CLOUDFLARE_ACCOUNT_ID                  – your Cloudflare account id
 *   CLOUDFLARE_API_TOKEN                    – API token with Stream:Edit permission
 *   CLOUDFLARE_STREAM_CUSTOMER_CODE         – optional; playback subdomain hash shown
 *                                             in the Stream dashboard ("Playback").
 *                                             Falls back to videodelivery.net.
 */

const CF_API = 'https://api.cloudflare.com/client/v4';

export function isCloudflareLiveConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
  );
}

function accountId(): string {
  const id = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!id) throw new Error('CLOUDFLARE_ACCOUNT_ID is not configured');
  return id;
}

function apiToken(): string {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN is not configured');
  return token;
}

/** Build the public HLS manifest URL for a live input. */
export function buildHlsUrl(liveInputUid: string): string {
  const code = process.env.CLOUDFLARE_STREAM_CUSTOMER_CODE;
  const host = code
    ? `customer-${code}.cloudflarestream.com`
    : 'videodelivery.net';
  return `https://${host}/${liveInputUid}/manifest/video.m3u8`;
}

export interface CloudflareLiveInput {
  uid: string;
  whipUrl: string;      // WebRTC WHIP ingest endpoint (browser POSTs SDP here)
  rtmpsUrl: string;     // for OBS / streaming apps
  rtmpsKey: string;     // RTMPS stream key
  hlsUrl: string;       // playback manifest
}

/** Create a live input on Cloudflare Stream. */
export async function createLiveInput(input: {
  title?: string;
  recording?: boolean;
}): Promise<CloudflareLiveInput> {
  const url = `${CF_API}/accounts/${accountId()}/stream/live_inputs`;

  const body: Record<string, unknown> = {
    meta: { name: input.title || 'Lumina Live' },
  };
  if (input.recording) {
    body.recording = { mode: 'automatic', timeoutSeconds: 30 };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const msg = json?.errors?.[0]?.message || `Cloudflare API error (${res.status})`;
    throw new Error(msg);
  }

  const result = json.result;
  return {
    uid: result.uid,
    whipUrl: result.webRTC?.url || '',
    rtmpsUrl: result.rtmps?.url || '',
    rtmpsKey: result.rtmps?.streamKey || '',
    hlsUrl: buildHlsUrl(result.uid),
  };
}

/** Delete a live input (stops the stream, removes any recording). */
export async function deleteLiveInput(liveInputUid: string): Promise<void> {
  const url = `${CF_API}/accounts/${accountId()}/stream/live_inputs/${liveInputUid}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiToken()}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok && !json?.success) {
    const msg = json?.errors?.[0]?.message || `Cloudflare delete error (${res.status})`;
    // A 404 / "not found" just means it was already cleaned up — not fatal.
    if (res.status !== 404) throw new Error(msg);
  }
}
