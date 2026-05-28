import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getAuthToken, PESAPAL_URLS } from '@/lib/pesapal';

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const { amount, currency = 'UGX', description = 'Premium Upgrade', user_email } = await req.json();

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Get Authenticated User from header
    const authHeader = req.headers.get('authorization');
    let userId = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      userId = user?.id;
    }

    const NOTIFICATION_ID = process.env.PESAPAL_NOTIFICATION_ID;
    const ENV = (process.env.PESAPAL_ENV || 'sandbox') as 'sandbox' | 'live';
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
      await supabaseAdmin.from('payment_transactions').insert({
        user_id: userId,
        order_tracking_id: orderData.order_tracking_id,
        merchant_reference: merchantReference,
        amount: parseFloat(amount),
        currency: currency,
        description: description,
        status: 'PENDING'
      });
    }

    return NextResponse.json({
      ...orderData,
      redirectUrl: orderData.redirect_url
    });
  } catch (err: any) {
    console.error('API Route Error:', err);
    return NextResponse.json({ error: err.message || 'Unknown error' }, { status: 500 });
  }
}
