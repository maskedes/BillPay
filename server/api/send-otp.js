process.noDeprecation = true;
const { sendSMS } = require('../lib/at');
const { createClient } = require('@supabase/supabase-js');

module.exports = async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { phoneNumber } = req.body;
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (!phoneNumber) {
        return res.status(400).json({ error: 'Phone number is required' });
    }

    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Authentication required to send OTP' });
    }

    try {
        const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
        const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
        
        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

        if (!user || authError) {
             return res.status(401).json({ error: 'Invalid token' });
        }

        // 1. Generate 6-digit OTP
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expiry = Date.now() + 5 * 60 * 1000; // 5 minutes

        // 2. Store in metadata securely
        await supabaseAdmin.auth.admin.updateUserById(user.id, {
            user_metadata: { 
              ...user.user_metadata, 
              pending_otp: otpCode, 
              otp_expiry: expiry 
            }
        });

        // 3. Send SMS via Africa's Talking
        const result = await sendSMS(phoneNumber, `Your Lumina BillPay verification code is: ${otpCode}. Valid for 5 minutes.`);

        if (result.success) {
            return res.status(200).json({ 
                success: true, 
                message: 'OTP sent successfully',
                status: 'pending' 
            });
        } else {
            return res.status(500).json({ success: false, error: result.error });
        }
    } catch (e) {
        console.error('Send OTP Error:', e);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};
