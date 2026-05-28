/**
 * Rate Limiter for Serverless Functions
 * Uses Supabase to track hits by IP or User ID
 */
module.exports = async function checkRateLimit(supabase, identifier, limit = 5, windowSeconds = 60) {
  try {
    // identifier could be IP or User ID
    const { data, error } = await supabase.rpc('increment_rate_limit', {
      target_id: identifier,
      window_seconds: windowSeconds
    });

    if (error) {
      console.error('Rate limit check error:', error);
      return { allowed: true }; // Fallback to allow if DB fails (protects UX)
    }

    const currentHits = data[0]?.current_hits || 0;
    return {
      allowed: currentHits <= limit,
      remaining: Math.max(0, limit - currentHits),
      current: currentHits
    };
  } catch (err) {
    console.error('Limiter exception:', err);
    return { allowed: true };
  }
};
