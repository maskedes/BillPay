process.noDeprecation = true;
// Health check / API list (Supabase dependency removed)
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    status: 'ok',
    service: 'billpay-pesapal-proxy',
    endpoints: [
      'POST /api/create-pesapal',
      'GET  /api/pesapal-webhook',
      'GET  /api/health'
    ]
  });
};
