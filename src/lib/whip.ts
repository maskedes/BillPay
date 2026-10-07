/**
 * Browser WHIP (WebRTC-HTTP Ingestion Protocol) publisher.
 *
 * Publishes a local MediaStream to a Cloudflare Stream live input. The host's
 * browser uploads once to Cloudflare's edge; Cloudflare then relays it to
 * viewers over HLS. No external npm dependency — plain RTCPeerConnection.
 */

const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

export interface WhipSession {
  close: () => void;
  pc: RTCPeerConnection;
}

/**
 * Start publishing `mediaStream` to the WHIP endpoint.
 * Resolves once the WebRTC connection is established.
 */
export async function startWhipPublish(
  whipUrl: string,
  mediaStream: MediaStream
): Promise<WhipSession> {
  const pc = new RTCPeerConnection({
    iceServers: STUN_SERVERS,
    bundlePolicy: 'max-bundle',
  });

  mediaStream.getTracks().forEach((track) => {
    pc.addTrack(track, mediaStream);
  });

  // Gather ICE candidates fully before sending the offer (non-trickle).
  const offer = await pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false });
  await pc.setLocalDescription(offer);

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out gathering ICE candidates.')), 12000);
    const check = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timeout);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', check);
    check();
  });

  // POST the offer to Cloudflare's WHIP endpoint.
  const res = await fetch(whipUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: pc.localDescription?.sdp,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    pc.close();
    throw new Error(`WHIP server rejected the stream (${res.status}). ${text.slice(0, 200)}`);
  }

  const answerSdp = await res.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

  const resourceUrl = res.headers.get('location') || whipUrl;

  return {
    pc,
    close: () => {
      // Gracefully signal end-of-stream to the WHIP server.
      fetch(resourceUrl, { method: 'DELETE' }).catch(() => {});
      pc.close();
    },
  };
}
