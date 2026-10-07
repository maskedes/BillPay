/**
 * Cloudflare RealtimeKit — server-side API client.
 *
 * Uses the v4 API at api.cloudflare.com/client/v4/accounts/{account_id}/realtime/kit/{app_id}
 * with a Cloudflare API token that has Realtime:Admin permission.
 *
 * Environment variables required:
 *   CLOUDFLARE_ACCOUNT_ID      – your Cloudflare account ID
 *   CLOUDFLARE_API_TOKEN        – Cloudflare API token with Realtime:Admin
 *   CLOUDFLARE_REALTIMEKIT_APP_ID – RealtimeKit app ID from the dashboard
 */

const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN ?? '';
const RTK_APP_ID = process.env.CLOUDFLARE_REALTIMEKIT_APP_ID ?? '';

const RTK_BASE = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/realtime/kit/${RTK_APP_ID}`;

/** The base URI the client SDK connects to (realtime.cloudflare.com). */
export const REALTIMEKIT_BASE_URI = 'realtime.cloudflare.com';

/** Whether the required env vars are configured. */
export function isRealtimeKitConfigured(): boolean {
  return Boolean(CF_ACCOUNT_ID && CF_API_TOKEN && RTK_APP_ID);
}

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer ${CF_API_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

// ---------------------------------------------------------------------------
// Meeting management
// ---------------------------------------------------------------------------

export interface RtkMeeting {
  id: string;
  title: string;
  status: 'ACTIVE' | 'INACTIVE';
  created_at: string;
}

/** Create a new RealtimeKit meeting room. */
export async function createMeeting(title: string): Promise<RtkMeeting> {
  const res = await fetch(`${RTK_BASE}/meetings`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ title }),
  });
  const json = await res.json();
  if (!json.success) {
    throw new Error(`RealtimeKit create meeting failed: ${JSON.stringify(json.error ?? json.errors)}`);
  }
  return json.data as RtkMeeting;
}

/** End (deactivate) a meeting. */
export async function endMeeting(meetingId: string): Promise<void> {
  const res = await fetch(`${RTK_BASE}/meetings/${meetingId}`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify({ status: 'INACTIVE' }),
  });
  const json = await res.json();
  if (!json.success) {
    console.error('RealtimeKit end meeting failed:', json);
  }
}

/**
 * Get the status of a meeting.
 * Returns 'ACTIVE' | 'INACTIVE' | null (if error/not found).
 */
export async function getMeetingStatus(meetingId: string): Promise<string | null> {
  try {
    const res = await fetch(`${RTK_BASE}/meetings/${meetingId}`, {
      method: 'GET',
      headers: headers(),
    });
    const json = await res.json();
    if (!json.success) return null;
    return json.data?.status ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Participant management
// ---------------------------------------------------------------------------

export interface RtkParticipant {
  id: string;
  token: string;
  preset_name: string;
  custom_participant_id: string;
  name?: string;
}

/**
 * Add a participant to a meeting and return their auth token.
 * @param presetName - e.g. "livestream_host" or "livestream_viewer"
 */
export async function addParticipant(
  meetingId: string,
  opts: {
    name: string;
    presetName: string;
    participantId: string;
  },
): Promise<RtkParticipant> {
  const res = await fetch(`${RTK_BASE}/meetings/${meetingId}/participants`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      name: opts.name,
      preset_name: opts.presetName,
      custom_participant_id: opts.participantId,
    }),
  });
  const json = await res.json();
  if (!json.success) {
    throw new Error(`RealtimeKit add participant failed: ${JSON.stringify(json.error ?? json.errors)}`);
  }
  return json.data as RtkParticipant;
}

// ---------------------------------------------------------------------------
// Presets (read-only, cached)
// ---------------------------------------------------------------------------

let _presetsCache: { name: string; id: string }[] | undefined;

export async function listPresets(): Promise<{ name: string; id: string }[]> {
  if (_presetsCache !== undefined) return _presetsCache;
  const res = await fetch(`${RTK_BASE}/presets`, { headers: headers() });
  const json = await res.json();
  if (!json.success) return [];
  const presets = json.data.map((p: any) => ({ name: p.name, id: p.id }));
  _presetsCache = presets;
  return presets;
}
