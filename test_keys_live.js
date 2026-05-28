
async function testKeys() {
  const url = "https://pay.pesapal.com/v3/api/Auth/RequestToken";
  const key = "T/Gqoz0dgjACfRlRKaRuELc2xPiNuPQh";
  const secret = "/FTarFitG8dpxO98PY1Hhz9KI5w=";

  console.log("Testing Pesapal LIVE keys...");
  
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ consumer_key: key, consumer_secret: secret })
    });
    
    const data = await res.json();
    console.log("Response:", data);
    
    if (data.token) {
      console.log("✅ SUCCESS: Keys are working!");
    } else {
      console.log("❌ FAILED: Keys are invalid or account not active.");
    }
  } catch (e) {
    console.error("Error connecting to Pesapal:", e.message);
  }
}

testKeys();
