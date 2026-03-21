const PESAPAL_CONSUMER_KEY = "T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh";
const PESAPAL_CONSUMER_SECRET = "/FTarFitG8dpxO98PY1Hhz9KI5w=";
const PESAPAL_ENV: "sandbox" | "live" = "sandbox"; // Change to 'live' if needed

const PESAPAL_BASE_URL = PESAPAL_ENV === 'live' 
  ? 'https://pay.pesapal.com/v3' 
  : 'https://cybqa.pesapal.com/pesapalv3';

async function getIpnId() {
  try {
    // 1. Get Token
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

    // 2. Get IPN List
    const ipnRes = await fetch(`${PESAPAL_BASE_URL}/api/URLSetup/GetIpnList`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    const ipnData = await ipnRes.json();
    console.log("Registered IPNs:");
    console.log(JSON.stringify(ipnData, null, 2));

  } catch (err) {
    console.error("Error:", err);
  }
}

getIpnId();
