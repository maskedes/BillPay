import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import DodoPayments from 'npm:dodopayments'

const DODO_PAYMENTS_API_KEY = Deno.env.get('DODO_PAYMENTS_API_KEY')
const DODO_PAYMENTS_PRODUCT_ID = Deno.env.get('DODO_PAYMENTS_PRODUCT_ID') // The "Donation" product ID

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Log all headers to debug the 401 error
  const allHeaders = Object.fromEntries(req.headers.entries())
  console.log('Incoming headers:', JSON.stringify(allHeaders, null, 2))

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    const body = await req.json()
    const { amount, description, type, metadata, product_id } = body

    if (!amount && !product_id) throw new Error('Amount or Product ID is required')
    if (!DODO_PAYMENTS_API_KEY) throw new Error('Dodo Payments API Key is missing')
    
    // Choose product: either from body or the default donation product
    const finalProductId = product_id || DODO_PAYMENTS_PRODUCT_ID
    if (!finalProductId) throw new Error('Product ID is missing')

    // 1. Create Dodo Checkout Session
    const merchantReference = crypto.randomUUID()
    
    // Ensure we send the user back to the frontend after payment
    const origin = req.headers.get('origin') || 'http://localhost:3000'
    const appCallbackUrl = `${origin}/billing?payment_returned=true`

    // We expect amount to be in UGX from the frontend.
    const dodoAmount = amount 

    const dodoClient = new DodoPayments({
      bearerToken: DODO_PAYMENTS_API_KEY,
      // For testing purposes, we force test_mode. 
      // In production, when using a live key, Dodo will automatically detect or you can set this to 'live_mode'.
      environment: 'test_mode' 
    })

    const checkoutSessionRequest: any = {
      product_cart: [
        {
          product_id: finalProductId,
          quantity: 1, 
        }
      ],
      customer: {
        email: user.email,
        name: user.user_metadata?.full_name || "User"
      },
      metadata: {
        merchant_reference: merchantReference,
        user_id: user.id,
        type: type || 'donation',
        creator_id: metadata?.creator_id || "",
        video_id: metadata?.video_id || ""
      },
      return_url: appCallbackUrl
    }

    // Add amount ONLY if it's provided and we need to override the Pay What You Want
    if (dodoAmount) {
      checkoutSessionRequest.product_cart[0].amount = dodoAmount
    }

    console.log('Creating Dodo Checkout Session with request:', JSON.stringify(checkoutSessionRequest, null, 2))

    const checkoutData = await dodoClient.checkoutSessions.create(checkoutSessionRequest)

    if (!checkoutData.session_id) {
      console.error('Dodo Payments Response Error:', checkoutData)
      throw new Error('Failed to create checkout session: No session_id returned')
    }

    console.log('Dodo Checkout Session created successfully:', checkoutData.session_id)

    // 2. Save transaction to DB
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { error: dbError } = await supabaseAdmin
      .from('payment_transactions')
      .insert({
        user_id: user.id,
        order_tracking_id: checkoutData.session_id, // We'll use Dodo's session_id as order_tracking_id
        merchant_reference: merchantReference,
        amount: amount,
        currency: 'UGX', // Consistent with order
        description: description || "Donation",
        status: 'PENDING',
        payment_method: 'dodo',
        type: type || 'donation',
        creator_id: metadata?.creator_id || null,
        video_id: metadata?.video_id || null,
        metadata: {
          ...metadata,
          dodo_session_id: checkoutData.session_id
        }
      })

    if (dbError) throw dbError

    return new Response(
      JSON.stringify({ 
        redirectUrl: checkoutData.checkout_url,
        sessionId: checkoutData.session_id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Function error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
