import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PESAPAL_CONSUMER_KEY = Deno.env.get('PESAPAL_CONSUMER_KEY')
const PESAPAL_CONSUMER_SECRET = Deno.env.get('PESAPAL_CONSUMER_SECRET')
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

serve(async (req) => {
  try {
    const url = new URL(req.url)
    const orderTrackingId = url.searchParams.get('OrderTrackingId')
    const merchantReference = url.searchParams.get('OrderMerchantReference')

    if (!orderTrackingId) {
      console.log('No OrderTrackingId provided in webhook')
      return new Response('No OrderTrackingId', { status: 200 })
    }

    console.log(`Processing webhook for OrderTrackingId: ${orderTrackingId}`)

    // 1. Get Pesapal Auth Token
    const token = await getPesapalToken();

    // 2. Get Transaction Status
    const statusRes = await fetch(`${PESAPAL_BASE_URL}/api/Transactions/GetTransactionStatus?orderTrackingId=${orderTrackingId}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    })

    const statusData = await statusRes.json()
    console.log('Pesapal Status Response:', statusData)

    const paymentStatus = statusData.payment_status_description // e.g., "Completed", "Failed"
    
    // 3. Update Database
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Find the transaction
    const { data: transaction, error: fetchError } = await supabaseAdmin
      .from('payment_transactions')
      .select('user_id, status, type, creator_id, video_id, amount, currency, merchant_reference')
      .eq('order_tracking_id', orderTrackingId)
      .single()

    if (fetchError || !transaction) {
      console.error('Transaction not found or error:', fetchError)
      // Return 500 so Pesapal retries (record might not be created yet)
      return new Response('Transaction not found or DB Error', { status: 500 })
    }

    // SECURITY: Verify merchant reference matches our internal record
    if (transaction.merchant_reference !== merchantReference) {
      console.error(`SECURITY: Merchant reference mismatch for ${orderTrackingId}. Expected: ${transaction.merchant_reference}, Got: ${merchantReference}`);
      return new Response('Invalid Reference', { status: 400 })
    }

    // SECURITY: Verify amount matches the expected price for subscriptions
    const PREMIUM_PLAN_PRICE = 19000;
    if (transaction.type === 'subscription' && transaction.amount !== PREMIUM_PLAN_PRICE) {
      console.error(`SECURITY: Amount mismatch for subscription ${orderTrackingId}. Expected: ${PREMIUM_PLAN_PRICE}, Got: ${transaction.amount}`);
      return new Response('Invalid Amount', { status: 400 })
    }

    // 3. Update Database with Atomic Guard
    const normalizedStatus = paymentStatus?.toLowerCase();
    const isCompleted = normalizedStatus === 'completed';

    // Only proceed with a status update if it's not already COMPLETED
    const { data: updatedTx, error: updateError } = await supabaseAdmin
      .from('payment_transactions')
      .update({
        status: isCompleted ? 'COMPLETED' : paymentStatus.toUpperCase(),
        raw_response: statusData,
        updated_at: new Date().toISOString()
      })
      .eq('order_tracking_id', orderTrackingId)
      .neq('status', 'COMPLETED') // ACOMIC GUARD: Prevent double-processing
      .select()
      .single()

    if (updateError) {
      if (updateError.code === 'PGRST116') {
        // This means no rows were updated because the .neq('status', 'COMPLETED') filter failed
        console.log(`Transaction ${orderTrackingId} already processed. Skipping duplicate hook.`);
        return new Response('Already processed', { status: 200 });
      }
      console.error('Error updating transaction:', updateError)
      throw updateError
    }

    // 4. Handle logical side-effects based on the update results
    if (isCompleted) {
      if (transaction.type === 'donation') {
        console.log(`Processing donation from ${transaction.user_id} to ${transaction.creator_id}`)
        
        await supabaseAdmin.from('donations').insert({
          donor_id: transaction.user_id,
          creator_id: transaction.creator_id,
          video_id: transaction.video_id,
          amount: transaction.amount,
          currency: transaction.currency,
          status: 'COMPLETED',
          merchant_reference: transaction.merchant_reference,
          order_tracking_id: orderTrackingId
        })

        // Notify creator
        await supabaseAdmin.from('notifications').insert({
          user_id: transaction.creator_id,
          type: 'donation_received',
          read: false
        })
        
        // Notify donor
        await supabaseAdmin.from('notifications').insert({
          user_id: transaction.user_id,
          type: 'donation_sent',
          read: false
        })
        
        console.log(`Donation processed successfully for tracking ID ${orderTrackingId}`)

      } else {
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 30); // 30-day subscription

        console.log(`Upgrading user ${transaction.user_id} to premium until ${expiryDate.toISOString()}`)
        const { error: profileError } = await supabaseAdmin
          .from('profiles')
          .update({ 
            is_premium: true,
            premium_expires_at: expiryDate.toISOString()
          })
          .eq('id', transaction.user_id)

        if (profileError) {
          console.error('Error upgrading profile:', profileError)
          throw profileError
        }

        // 5. Create a notification record for real-time alerting
        await supabaseAdmin.from('notifications').insert({
          user_id: transaction.user_id,
          type: 'subscription_success',
          read: false
        })
        console.log(`Notification sent to user ${transaction.user_id}`)
      }
    }

    return new Response(JSON.stringify({ message: "Webhook processed" }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    })

  } catch (error) {
    console.error('Webhook processing error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    })
  }
})
