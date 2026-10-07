import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  try {
    const { searchParams } = new URL(req.url)
    const orderTrackingId = searchParams.get('OrderTrackingId')
    const orderNotificationType = searchParams.get('OrderNotificationType')

    if (!orderTrackingId) return new Response('Missing OrderTrackingId', { status: 400 })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!!
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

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
    if (!authData.token) throw new Error('Auth failed')

    // 2. Cross-check status
    const statusRes = await fetch(
      `${Deno.env.get('PESAPAL_ENV') === 'live' ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3'}/api/Transactions/GetTransactionStatus?orderTrackingId=${orderTrackingId}`,
      {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authData.token}`
        }
      }
    )
    const statusData = await statusRes.json()
    
    // Pesapal status_code: 1 = Completed, 0 = Pending, 2 = Failed
    const status = statusData.status_code === 1 ? 'COMPLETED' : 
                   statusData.status_code === 0 ? 'PENDING' : 'FAILED'

    // 3. Update Transaction Record
    const { data: transaction, error: fetchError } = await supabaseAdmin
      .from('payment_transactions')
      .update({ 
        status: status, 
        updated_at: new Date().toISOString(),
        raw_response: statusData
      })
      .eq('order_tracking_id', orderTrackingId)
      .select()
      .single()

    if (fetchError) console.error('DB Update Error:', fetchError)

    // 4. Automated Actions
    if (status === 'COMPLETED' && transaction) {
      if (transaction.type === 'donation') {
        // Record the donation
        await supabaseAdmin.from('donations').insert({
          donor_id: transaction.user_id,
          creator_id: transaction.creator_id,
          video_id: transaction.video_id,
          amount: transaction.amount,
          currency: transaction.currency || 'UGX',
          status: 'COMPLETED',
          merchant_reference: transaction.merchant_reference,
          order_tracking_id: transaction.order_tracking_id
        })

        // Notify the creator
        if (transaction.creator_id) {
          await supabaseAdmin.from('notifications').insert({
            user_id: transaction.creator_id,
            type: 'donation_received',
            video_id: transaction.video_id,
            read: false
          })
        }

        // Notify the donor
        await supabaseAdmin.from('notifications').insert({
          user_id: transaction.user_id,
          type: 'donation_sent',
          video_id: transaction.video_id,
          read: false
        })
      }
      // NOTE: Premium subscriptions are now handled by the Dodo Payments webhook.
    } else if (status === 'FAILED' && transaction) {
      await supabaseAdmin.from('notifications').insert({
        user_id: transaction.user_id,
        type: 'payment',
        title: 'Payment Failed',
        message: `Your payment failed or was cancelled.`,
        read: false
      })
    }

    return new Response(JSON.stringify({
      orderNotificationType: orderNotificationType || 'IPNCHANGE',
      orderTrackingId: orderTrackingId,
      status: 200
    }), { headers: { 'Content-Type': 'application/json' } })

  } catch (err) {
    console.error('Webhook Error:', err)
    return new Response(err.message, { status: 500 })
  }
})
