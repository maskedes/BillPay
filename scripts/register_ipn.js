const { getAuthToken, PESAPAL_URLS } = require('./server/lib/pesapal');

async function registerLiveIPN() {
  try {
    const token = await getAuthToken();
    const ENV = process.env.PESAPAL_ENV || 'live';
    const urls = PESAPAL_URLS[ENV] || PESAPAL_URLS.live;
    const ipnUrl = "https://epornservers.vercel.app/api/pesapal-webhook";

    console.log(`Registering IPN URL: ${ipnUrl} on ${ENV}...`);

    const res = await fetch(urls.ipn, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        url: ipnUrl,
        ipn_notification_type: 'POST'
      })
    });

    const data = await res.json();
    console.log("Registration Response:", data);

    if (data.ipn_id) {
      console.log("\n✅ SUCCESS! Your IPN ID is:");
      console.log(data.ipn_id);
    } else {
      console.log("\n❌ FAILED to get IPN ID. Check the response above.");
    }
  } catch (err) {
    console.error("Error during IPN registration:", err.message);
  }
}

registerLiveIPN();
