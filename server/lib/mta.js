/**
 * Mobile Text Alerts (MTA) API Library
 * Replaces Twilio logic for SMS verification
 */

const API_BASE_URL = 'https://api.mobile-text-alerts.com/v3/verify/sms';
const API_TOKEN = process.env.MTA_API_TOKEN;

/**
 * Send an OTP code via Mobile Text Alerts.
 * @param {string} phoneNumber - The phone number in E.164 format.
 * @returns {Promise<object>} - MTA verification response containing verificationId.
 */
async function sendOTP(phoneNumber) {
    if (!API_TOKEN) {
        return { success: false, error: 'MTA_API_TOKEN is not configured' };
    }

    try {
        const response = await fetch(`${API_BASE_URL}/send-code`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                to: phoneNumber,
                serviceName: 'Lumina BillPay',
                timeoutSeconds: 300, // 5 minutes
                codeLength: 6
            })
        });

        const data = await response.json();
        
        if (response.ok && data.verificationId) {
            return { 
                success: true, 
                verificationId: data.verificationId,
                status: data.status || 'PENDING'
            };
        } else {
            console.error('MTA Send Error:', data);
            return { 
                success: false, 
                error: data.message || data.error?.message || 'Failed to send verification code' 
            };
        }
    } catch (error) {
        console.error('MTA Network Error:', error);
        return { success: false, error: 'Network error communicating with MTA' };
    }
}

/**
 * Verify an OTP code via Mobile Text Alerts.
 * @param {string} phoneNumber - The phone number in E.164 format.
 * @param {string} code - The code provided by the user.
 * @param {string} verificationId - The unique ID received from the send-code request.
 * @returns {Promise<object>} - MTA verification result.
 */
async function verifyOTP(phoneNumber, code, verificationId) {
    if (!API_TOKEN) {
        return { success: false, error: 'MTA_API_TOKEN is not configured' };
    }

    if (!verificationId) {
        return { success: false, error: 'Verification ID is missing' };
    }

    try {
        const response = await fetch(`${API_BASE_URL}/check-code`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                to: phoneNumber,
                verificationId: verificationId,
                code: code
            })
        });

        const data = await response.json();

        // MTA returns status codes like APPROVED, INVALID, EXPIRED
        if (data.status === 'APPROVED') {
            return { success: true, status: 'APPROVED' };
        } else {
            return { 
                success: false, 
                status: data.status, 
                message: data.message || `Verification failed: ${data.status}` 
            };
        }
    } catch (error) {
        console.error('MTA Verify Error:', error);
        return { success: false, error: 'Network error communicating with MTA' };
    }
}

module.exports = {
    sendOTP,
    verifyOTP
};
