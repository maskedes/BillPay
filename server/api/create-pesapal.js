process.noDeprecation = true;
const { createClient } = require('@supabase/supabase-js');
const { getAuthToken, PESAPAL_URLS } = require('../lib/pesapal');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { amount, currency = 'UGX', description = 'Premium Upgrade', user_email } = req.body || {};
    
    // Supabase Admin Client
    const supabase = createClient(
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // Get Authenticated User (if available)
    const authHeader = req.headers.authorization || req.headers.Authorization;
    let userId = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      userId = user?.id;
    }

    const CONSUMER_KEY = process.env.PESAPAL_CONSUMER_KEY;
    const NOTIFICATION_ID = process.env.PESAPAL_NOTIFICATION_ID;
    const ENV = process.env.PESAPAL_ENV || 'sandbox';
    const CALLBACK_URL = process.env.PESAPAL_CALLBACK_URL || 'https://lumina.qd.je/billing/callback';

    const urls = PESAPAL_URLS[ENV] || PESAPAL_URLS.sandbox;
    const token = await getAuthToken();

    const merchantReference = `ref_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const orderBody = {
      id: merchantReference,
      currency: currency,
      amount: parseFloat(amount),
      description: description,
      callback_url: CALLBACK_URL,
      notification_id: NOTIFICATION_ID,
      billing_address: { email_address: user_email || 'customer@example.com' }
    };

    const orderRes = await fetch(urls.order, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(orderBody)
    });

    const orderData = await orderRes.json();

    if (orderData.order_tracking_id) {
      // Save Pending Transaction to DB
      await supabase.from('payment_transactions').insert({
        user_id: userId,
        order_tracking_id: orderData.order_tracking_id,
        merchant_reference: merchantReference,
        amount: parseFloat(amount),
        currency: currency,
        description: description,
        status: 'PENDING'
      });
    }

    return res.status(200).json({
      ...orderData,
      redirectUrl: orderData.redirect_url
    });

  } catch (err) {
    console.error('Create Pesapal Error:', err);
    return res.status(500).json({ error: err.message });
  }
};
