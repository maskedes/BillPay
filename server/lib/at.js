/**
 * Africa's Talking SMS Library
 * Optimized for sending OTPs in Uganda/Kenya
 */

const AT_USERNAME = process.env.AT_USERNAME || 'sandbox';
const AT_API_KEY = process.env.AT_API_KEY;

/**
 * Send an SMS via Africa's Talking.
 * @param {string} to - Destination phone number.
 * @param {string} message - Message body.
 * @returns {Promise<object>} - AT API response summary.
 */
async function sendSMS(to, message) {
    if (!AT_API_KEY) {
        return { success: false, error: 'AT_API_KEY is not configured' };
    }

    try {
        const url = 'https://api.africastalking.com/version1/messaging';
        const params = new URLSearchParams();
        params.append('username', AT_USERNAME);
        params.append('to', to);
        params.append('message', message);

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Accept': 'application/json',
                'apikey': AT_API_KEY
            },
            body: params
        });

        const data = await response.json();
        
        // Check if message was sent successfully
        const recipient = data.SMSMessageData?.Recipients?.[0];
        if (recipient && (recipient.status === 'Success' || recipient.status === 'Sent')) {
            return { success: true, messageId: recipient.messageId };
        } else {
            console.error('AT Send Error:', data);
            return { 
                success: false, 
                error: recipient?.status || 'Failed to deliver SMS' 
            };
        }
    } catch (error) {
        console.error('AT Network Error:', error);
        return { success: false, error: 'Network error communicating with Africa\'s Talking' };
    }
}

module.exports = {
    sendSMS
};
