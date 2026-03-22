import { supabase } from './supabase';

export const initiatePremiumPayment = async (amount: number = 3500) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new Error('You must be logged in to upgrade to premium');
    }

    const { data: { session } } = await supabase.auth.getSession();
    const { data, error } = await supabase.functions.invoke('create-pesapal-payment', {
      headers: {
        Authorization: `Bearer ${session?.access_token}`,
      },
      body: { 
        amount: amount || 19000, 
        description: 'Lumina Studio Premium Subscription',
        type: 'premium'
      }
    });

    if (error) throw error;
    
    if (data?.redirectUrl) {
      // For web, we redirect the window. 
      // For mobile (if this was React Native), we would use WebBrowser.
      window.location.href = data.redirectUrl;
    }

    return data;
  } catch (error) {
    console.error('Payment initiation failed:', error);
    throw error;
  }
};

export const checkPaymentStatus = async (orderTrackingId: string) => {
  const { data, error } = await supabase
    .from('payment_transactions')
    .select('status')
    .eq('order_tracking_id', orderTrackingId)
    .single();

  if (error) throw error;
  return data?.status;
};
