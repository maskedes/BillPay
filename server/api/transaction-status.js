process.noDeprecation = true;
const { createClient } = require('@supabase/supabase-js');

/**
 * GET /api/transaction-status?orderTrackingId=xxx
 * 
 * Check the status of a payment transaction from the database.
 * Requires Authorization header with Supabase JWT.
 */
module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
      return res.status(500).json({ error: 'Server configuration error' });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

    // Authenticate the requesting user
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized — missing token' });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: 'Unauthorized — invalid token' });
    }

    const { orderTrackingId } = req.query || {};

    if (orderTrackingId) {
      // Get specific transaction
      const { data, error } = await supabaseAdmin
        .from('payment_transactions')
        .select('id, status, amount, currency, description, created_at, updated_at')
        .eq('order_tracking_id', orderTrackingId)
        .eq('user_id', user.id)
        .single();

      if (error) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      return res.status(200).json(data);
    } else {
      // Get all transactions for user
      const { data, error } = await supabaseAdmin
        .from('payment_transactions')
        .select('id, status, amount, currency, description, created_at, updated_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        return res.status(500).json({ error: 'Failed to fetch transactions' });
      }

      return res.status(200).json({ transactions: data });
    }

  } catch (err) {
    console.error('Transaction Status Error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
};
