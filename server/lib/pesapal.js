const PESAPAL_URLS = {
  sandbox: {
    auth: 'https://cybqa.pesapal.com/pesapalv3/api/Auth/RequestToken',
    order: 'https://cybqa.pesapal.com/pesapalv3/api/Transactions/SubmitOrderRequest',
    status: 'https://cybqa.pesapal.com/pesapalv3/api/Transactions/GetTransactionStatus',
    ipn: 'https://cybqa.pesapal.com/pesapalv3/api/URLSetup/RegisterIPN'
  },
  live: {
    auth: 'https://pay.pesapal.com/v3/api/Auth/RequestToken',
    order: 'https://pay.pesapal.com/v3/api/Transactions/SubmitOrderRequest',
    status: 'https://pay.pesapal.com/v3/api/Transactions/GetTransactionStatus',
    ipn: 'https://pay.pesapal.com/v3/api/URLSetup/RegisterIPN'
  }
};

async function getAuthToken() {
  const CONSUMER_KEY = process.env.PESAPAL_CONSUMER_KEY;
  const CONSUMER_SECRET = process.env.PESAPAL_CONSUMER_SECRET;
  const ENV = process.env.PESAPAL_ENV || 'sandbox';
  const urls = PESAPAL_URLS[ENV] || PESAPAL_URLS.sandbox;

  const res = await fetch(urls.auth, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ consumer_key: CONSUMER_KEY, consumer_secret: CONSUMER_SECRET })
  });
  
  const data = await res.json();
  if (!data.token) {
    throw new Error(`Pesapal Auth Failed: ${data.message || 'Invalid Credentials'}`);
  }
  return data.token;
}

async function getTransactionStatus(orderTrackingId) {
  const token = await getAuthToken();
  const ENV = process.env.PESAPAL_ENV || 'sandbox';
  const urls = PESAPAL_URLS[ENV] || PESAPAL_URLS.sandbox;

  const res = await fetch(`${urls.status}?orderTrackingId=${orderTrackingId}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  });

  return await res.json();
}

module.exports = {
  getAuthToken,
  getTransactionStatus,
  PESAPAL_URLS
};
