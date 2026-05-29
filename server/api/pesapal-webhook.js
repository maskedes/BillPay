process.noDeprecation = true;
const { createClient } = require('@supabase/supabase-js');
const { getTransactionStatus } = require('../lib/pesapal');

module.exports = async function handler(req, res) {
  // Acknowledge Pesapal immediately if possible, or process first
  const orderTrackingId = req.query?.OrderTrackingId || req.body?.OrderTrackingId;
  const orderNotificationType = req.query?.OrderNotificationType || req.body?.OrderNotificationType;

  if (!orderTrackingId) {
    return res.status(400).json({ error: 'Missing OrderTrackingId' });
  }

  console.log(`[IPN Notification] ID: ${orderTrackingId}, Type: ${orderNotificationType}`);

  try {
    const supabase = createClient(
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // 1. Cross-check status with Pesapal (Real-time update)
    const pesapalStatus = await getTransactionStatus(orderTrackingId);
    console.log(`[Pesapal Status Response]`, pesapalStatus);

    const status = pesapalStatus.status_code === 1 ? 'COMPLETED' : 
                   pesapalStatus.status_code === 0 ? 'PENDING' : 'FAILED';

    // 2. Update Database Transaction Record
    const { data: transaction, error: fetchError } = await supabase
      .from('payment_transactions')
      .update({ 
        status: status, 
        updated_at: new Date().toISOString(),
        raw_response: pesapalStatus
      })
      .eq('order_tracking_id', orderTrackingId)
      .select()
      .single();

    if (fetchError) {
      console.error('[Webhook Error] Failed to update transaction:', fetchError);
    }

    // 3. If COMPLETED, perform automated actions
    if (status === 'COMPLETED' && transaction) {
      // Auto-upgrade to Premium if description indicates subscription
      if (transaction.description.toLowerCase().includes('premium') || transaction.amount >= 50000) {
        await supabase
          .from('profiles')
          .update({ is_premium: true, updated_at: new Date().toISOString() })
          .eq('id', transaction.user_id);
        
        console.log(`[Automated Action] User ${transaction.user_id} upgraded to PREMIUM`);
      }

      // Add notification for the user
      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        type: 'payment',
        title: 'Payment Successful',
        message: `Your payment of ${transaction.amount} ${transaction.currency} was successful.`,
        read: false
      });
    } else if (status === 'FAILED' && transaction) {
      // Add failure notification
      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        type: 'payment',
        title: 'Payment Failed',
        message: `Your payment of ${transaction.amount} ${transaction.currency} could not be processed.`,
        read: false
      });
    }

    // Always acknowledge Pesapal to stop further IPNs for this event
    return res.status(200).json({
      orderNotificationType: orderNotificationType || 'IPNCHANGE',
      orderTrackingId: orderTrackingId,
      status: 200
    });

  } catch (err) {
    console.error('[IPN Processing Error]', err);
    // Even if processing fails, acknowledging Pesapal is safer to prevent infinite retries if the error is persistent
    return res.status(500).json({ error: err.message });
  }
};
