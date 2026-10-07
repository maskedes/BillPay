import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!!
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // Auth check
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No authorization header')

    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''))
    if (userError || !user) throw new Error('Invalid user session')

    const { amount, currency = 'UGX', description = 'Donation', metadata, type = 'donation' } = await req.json()
    const creatorId = metadata?.creator_id || null
    const videoId = metadata?.video_id || null

    // 1. Get Auth Token
    const authRes = await fetch(
      Deno.env.get('PESAPAL_ENV') === 'live' 
        ? 'https://pay.pesapal.com/v3/api/Auth/RequestToken' 
        : 'https://cybqa.pesapal.com/pesapalv3/api/Auth/RequestToken',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          consumer_key: Deno.env.get('PESAPAL_CONSUMER_KEY'),
          consumer_secret: Deno.env.get('PESAPAL_CONSUMER_SECRET')
        })
      }
    )
    const authData = await authRes.json()
    if (!authData.token) throw new Error(`Pesapal Auth Failed: ${authData.message || 'Check credentials'}`)

    const merchantReference = `ref_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    
    // 2. Submit Order
    const orderRes = await fetch(
      Deno.env.get('PESAPAL_ENV') === 'live'
        ? 'https://pay.pesapal.com/v3/api/Transactions/SubmitOrderRequest'
        : 'https://cybqa.pesapal.com/pesapalv3/api/Transactions/SubmitOrderRequest',
      {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authData.token}`
        },
        body: JSON.stringify({
          id: merchantReference,
          currency: currency,
          amount: parseFloat(amount),
          description: description,
          callback_url: Deno.env.get('PESAPAL_CALLBACK_URL') || 'https://lumina.qd.je/billing/callback',
          notification_id: Deno.env.get('PESAPAL_NOTIFICATION_ID'),
          billing_address: { email_address: user.email }
        })
      }
    )

    const orderData = await orderRes.json()
    if (!orderData.order_tracking_id) throw new Error(`Pesapal Order Failed: ${JSON.stringify(orderData)}`)

    // 3. Save to DB
    await supabaseAdmin.from('payment_transactions').insert({
      user_id: user.id,
      order_tracking_id: orderData.order_tracking_id,
      merchant_reference: merchantReference,
      amount: parseFloat(amount),
      currency: currency,
      description: description,
      status: 'PENDING',
      type: type,
      creator_id: creatorId,
      video_id: videoId,
      payment_method: 'pesapal',
      metadata: metadata || {}
    })

    return new Response(
      JSON.stringify({ 
        ...orderData,
        redirectUrl: orderData.redirect_url // Normalize for frontend
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
