process.noDeprecation = true;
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

    const { phoneNumber, code } = req.body;
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (!phoneNumber || !code) {
        return res.status(400).json({ error: 'Phone number and code are required' });
    }

    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Authentication required to verify OTP' });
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

        // 1. Fetch OTP from metadata
        const metadata = user.user_metadata || {};
        const storedOTP = metadata.pending_otp;
        const expiry = metadata.otp_expiry;

        // 2. Validate
        if (!storedOTP || !expiry) {
            return res.status(400).json({ success: false, message: 'No pending verification found' });
        }

        if (Date.now() > Number(expiry)) {
            return res.status(400).json({ success: false, message: 'Verification code has expired' });
        }

        if (code.trim() !== storedOTP.toString()) {
            return res.status(400).json({ success: false, message: 'Invalid verification code' });
        }

        // 3. OTP is valid - Update user metadata to clear pending and mark verified
        const updatedMetadata = { ...metadata };
        delete updatedMetadata.pending_otp;
        delete updatedMetadata.otp_expiry;
        updatedMetadata.phone_verified = true;
        updatedMetadata.verified_phone = phoneNumber;

        await supabaseAdmin.auth.admin.updateUserById(user.id, {
            user_metadata: updatedMetadata
        });

        // 4. Update the profile record as well for easy access
        await supabaseAdmin
            .from('profiles')
            .update({ verified_phone: phoneNumber, is_verified: true })
            .eq('id', user.id);

        return res.status(200).json({ 
            success: true, 
            message: 'OTP verified and account updated',
            status: 'APPROVED' 
        });

    } catch (e) {
        console.error('Verify OTP Error:', e);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};
