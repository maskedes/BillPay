/**
 * Cloudflare Cron Worker — sweeps dead RealtimeKit meetings.
 *
 * Every minute, this worker calls our Vercel API's sweep endpoint
 * which checks all active 'realtimekit' sessions against the
 * RealtimeKit API and deletes stale ones from the database.
 *
 * Deploy with: cd cloudflare-workers/rtk-sweep-cron && wrangler deploy
 */

export default {
  async scheduled(event, env) {
    const sweepUrl = env.SWEEP_URL;

    if (!sweepUrl) {
      console.error('SWEEP_URL not configured');
      return;
    }

    try {
      const response = await fetch(sweepUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (result.swept > 0) {
        console.log(
          `Sweep complete: ${result.swept} stale session(s) removed ` +
          `(checked ${result.totalChecked} total)`
        );
      } else {
        console.log(`Sweep complete: 0 stale sessions (checked ${result.totalChecked || 0})`);
      }
    } catch (err) {
      console.error('Sweep request failed:', err.message);
    }
  },
};
