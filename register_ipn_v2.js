const CONSUMER_KEY = "T/Gqoz0dgjACfRlRKaRuELc2xPiNuPQh";
const CONSUMER_SECRET = "/FTarFitG8dpxO98PY1Hhz9KI5w=";
const IPN_URL = "https://epornservers.vercel.app/api/pesapal-webhook";
const AUTH_URL = "https://pay.pesapal.com/v3/api/Auth/RequestToken";
const REG_URL = "https://pay.pesapal.com/v3/api/URLSetup/RegisterIPN";

async function run() {
  console.log("--- STARTING LIVE IPN REGISTRATION ---");
  
  try {
    // 1. Get Token
    const authRes = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ consumer_key: CONSUMER_KEY, consumer_secret: CONSUMER_SECRET })
    });
    const authData = await authRes.json();
    
    if (!authData.token) {
      console.error("Auth Failed:", authData);
      return;
    }
    
    console.log("Auth Token obtained.");

    // 2. Register IPN
    const regRes = await fetch(REG_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authData.token}`,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        url: IPN_URL,
        ipn_notification_type: "POST"
      })
    });
    
    const regData = await regRes.json();
    console.log("Registration Response:", regData);
    
    if (regData.ipn_id) {
      console.log("\n✅ SUCCESS! YOUR NOTIFICATION_ID IS:");
      console.log(regData.ipn_id);
    } else {
      console.log("\n❌ FAILED. Response did not contain ipn_id.");
    }

  } catch (e) {
    console.error("Script Error:", e.message);
  }
}

run();
