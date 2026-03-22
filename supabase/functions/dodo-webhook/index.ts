import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import DodoPayments from 'npm:dodopayments'

const DODO_PAYMENTS_WEBHOOK_SECRET = Deno.env.get('DODO_PAYMENTS_WEBHOOK_SECRET')

serve(async (req) => {
  try {
    const body = await req.text()
    const headers = Object.fromEntries(req.headers.entries())

    if (!DODO_PAYMENTS_WEBHOOK_SECRET) {
      console.error('CRITICAL: DODO_PAYMENTS_WEBHOOK_SECRET is missing')
      return new Response('No secret configured', { status: 500 })
    }

    // 1. Verify and unwrap the webhook
    const client = new DodoPayments({ bearerToken: '' }) // Bearer token not needed for unwrap
    let event;
    try {
      event = client.webhooks.unwrap(body, headers, DODO_PAYMENTS_WEBHOOK_SECRET)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return new Response('Invalid signature', { status: 401 })
    }

    console.log(`Processing Dodo webhook: ${event.type}`, event.data)

    // 2. Handle specific event types
    if (event.type === 'payment.succeeded') {
      const paymentData = event.data
      const metadata = paymentData.metadata
      const merchantReference = metadata?.merchant_reference
      const dodoPaymentId = paymentData.transaction_id

      if (!merchantReference) {
        console.error('No merchant_reference found in metadata')
        return new Response('No merchant_reference', { status: 200 })
      }

      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      )

      // 3. Update Database
      // Find the transaction by merchant_reference
      const { data: transaction, error: fetchError } = await supabaseAdmin
        .from('payment_transactions')
        .select('*')
        .eq('merchant_reference', merchantReference)
        .single()

      if (fetchError || !transaction) {
        console.error('Transaction not found for reference:', merchantReference, fetchError)
        // Return 500 so Dodo retries (record might not be created yet)
        return new Response('Transaction not found', { status: 500 })
      }

      // SECURITY: Verify internal amount and gateway amount for subscriptions
      const PREMIUM_PLAN_PRICE = 19000;
      const gatewayAmount = paymentData.total_amount; // Dodo's actual paid amount

      if (transaction.type !== 'donation') {
         // Check 1: Internal record must match premium price
         if (transaction.amount !== PREMIUM_PLAN_PRICE) {
            console.error(`SECURITY: Internal amount mismatch for ${merchantReference}. Expected: ${PREMIUM_PLAN_PRICE}, DB: ${transaction.amount}`);
            return new Response('Invalid Internal Amount', { status: 400 })
         }
         // Check 2: Actual paid amount must match premium price
         if (gatewayAmount !== PREMIUM_PLAN_PRICE) {
            console.error(`SECURITY: Gateway paid amount mismatch for ${merchantReference}. Expected: ${PREMIUM_PLAN_PRICE}, Provider: ${gatewayAmount}`);
            return new Response('Provider Payment Amount Mismatch', { status: 400 })
         }
      }

      // 3. Update Database with Atomic Guard
      const { data: updatedTx, error: updateError } = await supabaseAdmin
        .from('payment_transactions')
        .update({
          status: 'COMPLETED',
          order_tracking_id: dodoPaymentId,
          raw_response: paymentData,
          updated_at: new Date().toISOString()
        })
        .eq('id', transaction.id)
        .neq('status', 'COMPLETED') // ATOMIC GUARD
        .select()
        .single()

      if (updateError) {
        if (updateError.code === 'PGRST116') {
          console.log(`Transaction ${merchantReference} already processed. Skipping.`);
          return new Response('Already processed', { status: 200 });
        }
        console.error('Error updating transaction:', updateError)
        throw updateError
      }

        // 4. Handle based on Type
        if (transaction.type === 'donation') {
          console.log(`Processing donation from ${transaction.user_id} to ${transaction.creator_id}`)
          
          await supabaseAdmin.from('donations').insert({
            donor_id: transaction.user_id,
            creator_id: transaction.creator_id,
            video_id: transaction.video_id,
            amount: transaction.amount,
            currency: transaction.currency || 'UGX',
            status: 'COMPLETED',
            merchant_reference: merchantReference,
            order_tracking_id: dodoPaymentId
          })

          // Notify creator
          await supabaseAdmin.from('notifications').insert({
            user_id: transaction.creator_id,
            type: 'donation_received',
            read: false,
            // metadata should match your app's notification format
            metadata: {
              donor_id: transaction.user_id,
              amount: transaction.amount,
              video_id: transaction.video_id
            }
          })
          
          // Notify donor
          await supabaseAdmin.from('notifications').insert({
            user_id: transaction.user_id,
            type: 'donation_sent',
            read: false,
            metadata: {
              creator_id: transaction.creator_id,
              amount: transaction.amount
            }
          })
          
          console.log(`Donation processed successfully for reference ${merchantReference}`)

        } else {
          // Default to premium upgrade if it's not a donation
          const expiryDate = new Date();
          expiryDate.setDate(expiryDate.getDate() + 30); // 30-day subscription

          console.log(`Upgrading user ${transaction.user_id} to premium until ${expiryDate.toISOString()}`)
          await supabaseAdmin
            .from('profiles')
            .update({ 
               is_premium: true,
               premium_expires_at: expiryDate.toISOString()
            })
            .eq('id', transaction.user_id)

          await supabaseAdmin.from('notifications').insert({
            user_id: transaction.user_id,
            type: 'subscription_success',
            read: false
          })
        }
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
