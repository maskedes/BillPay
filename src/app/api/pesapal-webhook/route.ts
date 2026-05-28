import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getTransactionStatus } from '@/lib/pesapal';

export async function POST(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderTrackingId = searchParams.get('OrderTrackingId');
    const orderNotificationType = searchParams.get('OrderNotificationType');

    if (!orderTrackingId) {
      return NextResponse.json({ error: 'Missing OrderTrackingId' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Cross-check status with Pesapal
    const pesapalStatus = await getTransactionStatus(orderTrackingId);
    
    const status = pesapalStatus.status_code === 1 ? 'COMPLETED' : 
                   pesapalStatus.status_code === 0 ? 'PENDING' : 'FAILED';

    // 2. Update Transaction Record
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
      console.error('[Webhook Error]', fetchError);
    }

    // 3. Automated Actions (Premium Upgrade)
    if (status === 'COMPLETED' && transaction) {
      if (transaction.description.toLowerCase().includes('premium') || transaction.amount >= 19000) {
        await supabase
          .from('profiles')
          .update({ is_premium: true, updated_at: new Date().toISOString() })
          .eq('id', transaction.user_id);
      }

      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        type: 'payment',
        title: 'Payment Successful',
        message: `Your payment of ${transaction.amount} ${transaction.currency} was successful. Premium is active!`,
        read: false
      });
    } else if (status === 'FAILED' && transaction) {
      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        type: 'payment',
        title: 'Payment Failed',
        message: `Your payment of ${transaction.amount} ${transaction.currency} failed or was cancelled.`,
        read: false
      });
    }

    return NextResponse.json({
      orderNotificationType: orderNotificationType || 'IPNCHANGE',
      orderTrackingId: orderTrackingId,
      status: 200
    });

  } catch (err: any) {
    console.error('[Webhook Processing Error]', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Handle GET requests if Pesapal uses them
export async function GET(req: Request) {
  return POST(req);
}
