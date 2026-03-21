const PESAPAL_KEYS = [
  { key: "T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh", secret: "/FTarFitG8dpxO98PY1Hhz9KI5w=" },
  { key: "T/GqozodgjACfRIRKaRuELc2xPiNuPQh", secret: "/FTarFitG8dpxO98PY1Hhz9KI5w=" }
];

const ENVS = ["sandbox", "live"];

async function testKeys() {
  for (const env of ENVS) {
    const baseUrl = env === 'live' ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3';
    console.log(`\nTesting ${env} environment...`);
    
    for (const {key, secret} of PESAPAL_KEYS) {
      console.log(`  Key: ${key}`);
      try {
        const authRes = await fetch(`${baseUrl}/api/Auth/RequestToken`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            consumer_key: key,
            consumer_secret: secret
          })
        });

        const authData = await authRes.json();
        if (authData.token) {
          console.log(`    ✅ SUCCESS! Token found.`);
          
          // Get IPN List
          const ipnRes = await fetch(`${baseUrl}/api/URLSetup/GetIpnList`, {
            method: 'GET',
            headers: {
              'Accept': 'application/json',
              'Authorization': `Bearer ${authData.token}`
            }
          });
          const ipnData = await ipnRes.json();
          console.log(`    IPN List:`, JSON.stringify(ipnData, null, 2));
          return;
        } else {
          console.log(`    ❌ Failed: ${authData.error?.code || 'Unknown error'}`);
        }
      } catch (err) {
        console.log(`    💥 Error: ${err.message}`);
      }
    }
  }
}

testKeys();
