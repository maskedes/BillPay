const CONSUMER_KEY = "T/Gqoz0dgjACfRlRKaRuELc2xPiNuPQh";
const CONSUMER_SECRET = "/FTarFitG8dpxO98PY1Hhz9KI5w=";
const IPN_URL = "https://qpcajgjkqdgwonazgcpu.supabase.co/functions/v1/pesapal-webhook";
const AUTH_URL = "https://pay.pesapal.com/v3/api/Auth/RequestToken";
const REG_URL = "https://pay.pesapal.com/v3/api/URLSetup/RegisterIPN";

async function run() {
  console.log("--- REGISTERING SUPABASE IPN URL ---");
  
  try {
    const authRes = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ consumer_key: CONSUMER_KEY, consumer_secret: CONSUMER_SECRET })
    });
    const authData = await authRes.json();
    if (!authData.token) return console.error("Auth Failed");

    const regRes = await fetch(REG_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authData.token}`,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ url: IPN_URL, ipn_notification_type: "POST" })
    });
    const regData = await regRes.json();
    console.log("Registration Response:", regData);
    
    if (regData.ipn_id) {
       console.log("✅ New Supabase Notification ID:", regData.ipn_id);
    }
  } catch (e) { console.error(e); }
}

run();
