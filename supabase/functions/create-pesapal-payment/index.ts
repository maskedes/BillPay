import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PESAPAL_CONSUMER_KEY = Deno.env.get('PESAPAL_CONSUMER_KEY')
const PESAPAL_CONSUMER_SECRET = Deno.env.get('PESAPAL_CONSUMER_SECRET')
const PESAPAL_IPN_ID = Deno.env.get('PESAPAL_NOTIFICATION_ID')
const PESAPAL_CALLBACK_URL = Deno.env.get('PESAPAL_CALLBACK_URL')
const PESAPAL_ENV = Deno.env.get('PESAPAL_ENV') || 'sandbox'

const PESAPAL_BASE_URL = PESAPAL_ENV === 'live' 
  ? 'https://pay.pesapal.com/v3' 
  : 'https://cybqa.pesapal.com/pesapalv3'

// In-memory cache for Deno isolates (survives warm starts)
let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getPesapalToken() {
  if (cachedToken && Date.now() < tokenExpiry) {
    console.log("Using cached Pesapal token");
    return cachedToken;
  }

  console.log("Fetching new Pesapal token");
  const authRes = await fetch(`${PESAPAL_BASE_URL}/api/Auth/RequestToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      consumer_key: PESAPAL_CONSUMER_KEY,
      consumer_secret: PESAPAL_CONSUMER_SECRET
    })
  });

  const authData = await authRes.json();
  if (!authData.token) throw new Error('Failed to get Pesapal token');

  cachedToken = authData.token;
  // Tokens are usually valid for 1 hour, we buffer to 55 minutes
  tokenExpiry = Date.now() + (55 * 60 * 1000); 
  return cachedToken;
}

if (!PESAPAL_CONSUMER_KEY || !PESAPAL_CONSUMER_SECRET || !PESAPAL_IPN_ID) {
  console.error("CRITICAL: Pesapal secrets are missing!", {
    hasKey: !!PESAPAL_CONSUMER_KEY,
    hasSecret: !!PESAPAL_CONSUMER_SECRET,
    hasIpnId: !!PESAPAL_IPN_ID
  });
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing or invalid Authorization header' }), { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Session invalid' }), { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const body = await req.json()
    const { amount, description, type, metadata } = body

    const PRICING: Record<string, number> = {
      'subscription': 19000, // Fixed price: 19,000 UGX (~$5)
      // For donations, we still accept the client amount, but we can add min/max limits here if needed
      'donation': amount 
    }

    const finalAmount = PRICING[type]
    if (!finalAmount || finalAmount <= 0) throw new Error('Invalid payment amount or type')

    // 1. Get Pesapal Auth Token
    const token = await getPesapalToken();

    // 2. Auto-Register IPN if not provided
    let notificationId = Deno.env.get('PESAPAL_NOTIFICATION_ID')
    
    if (!notificationId) {
      console.log("No Notification ID found, attempting to register/list...")
      const ipnUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/pesapal-webhook`
      
      const registerRes = await fetch(`${PESAPAL_BASE_URL}/api/URLSetup/RegisterIPN`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          url: ipnUrl,
          ipn_notification_type: 'POST'
        })
      })
      
      const registerData = await registerRes.json()
      notificationId = registerData.ipn_id
      
      if (notificationId) {
        console.log("Successfully registered IPN. ID:", notificationId)
      } else {
        // Try to get from existing list if registration failed (meaning it's already there)
        const listRes = await fetch(`${PESAPAL_BASE_URL}/api/URLSetup/GetIpnList`, {
          method: 'GET',
          headers: { 'Accept': 'application/json', 'Authorization': `Bearer ${token}` }
        })
        const listData = await listRes.json()
        const existing = listData.find((i: any) => i.url === ipnUrl)
        notificationId = existing?.ipn_id
      }
    }

    if (!notificationId) throw new Error("Could not obtain a Pesapal Notification ID")

    // 3. Submit Order
    const merchantReference = crypto.randomUUID()
    
    // Ensure we send the user back to the frontend after payment
    const origin = req.headers.get('origin') || 'http://localhost:3000'
    const appCallbackUrl = `${origin}/billing?payment_returned=true`

    const orderRequest = {
      id: merchantReference,
      currency: "UGX", 
      amount: finalAmount,
      description: description || "Premium Subscription",
      callback_url: appCallbackUrl,
      notification_id: notificationId,
      billing_address: {
        email_address: user.email,
        phone_number: user.user_metadata?.phone || "",
        country_code: "",
        first_name: user.user_metadata?.full_name?.split(' ')[0] || "User",
        last_name: user.user_metadata?.full_name?.split(' ')[1] || "",
        line_1: "",
        line_2: "",
        city: "",
        state: "",
        postal_code: "",
        zip_code: ""
      }
    }

    const orderRes = await fetch(`${PESAPAL_BASE_URL}/api/Transactions/SubmitOrderRequest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(orderRequest)
    })

    const orderData = await orderRes.json()
    if (!orderData.order_tracking_id) {
      console.error('Pesapal SubmitOrder Error:', orderData)
      const errorMessage = orderData.error?.message || orderData.message || 'Failed to submit order'
      throw new Error(`Pesapal Error: ${errorMessage}`)
    }

    // 3. Save transaction to DB
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { error: dbError } = await supabaseAdmin
      .from('payment_transactions')
      .insert({
        user_id: user.id,
        order_tracking_id: orderData.order_tracking_id,
        merchant_reference: merchantReference,
        amount: finalAmount,
        currency: 'UGX', // Consistent with order
        description: description,
        status: 'PENDING',
        payment_method: 'pesapal',
        type: type || 'subscription',
        creator_id: metadata?.creator_id || null,
        video_id: metadata?.video_id || null,
        metadata: metadata || {}
      })

    if (dbError) throw dbError

    return new Response(
      JSON.stringify({ 
        redirectUrl: orderData.redirect_url,
        orderTrackingId: orderData.order_tracking_id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
