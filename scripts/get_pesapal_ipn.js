const PESAPAL_CONSUMER_KEY = "T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh";
const PESAPAL_CONSUMER_SECRET = "/FTarFitG8dpxO98PY1Hhz9KI5w=";
const PESAPAL_ENV = "sandbox"; 

const PESAPAL_BASE_URL = PESAPAL_ENV === 'live' 
  ? 'https://pay.pesapal.com/v3' 
  : 'https://cybqa.pesapal.com/pesapalv3';

async function getIpnId() {
  try {
    const authRes = await fetch(`${PESAPAL_BASE_URL}/api/Auth/RequestToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consumer_key: PESAPAL_CONSUMER_KEY,
        consumer_secret: PESAPAL_CONSUMER_SECRET
      })
    });

    const authData = await authRes.json();
    if (!authData.token) {
      console.error("Auth Failed:", authData);
      return;
    }
    const token = authData.token;

    const ipnRes = await fetch(`${PESAPAL_BASE_URL}/api/URLSetup/RegisterIPN`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        url: "https://qpcajgjkqdgwonazgcpu.supabase.co/functions/v1/pesapal-webhook",
        ipn_notification_type: "POST"
      })
    });

    const ipnData = await ipnRes.json();
    console.log("Registration Response:");
    console.log(JSON.stringify(ipnData, null, 2));

  } catch (err) {
    console.error("Error:", err);
  }
}

getIpnId();
