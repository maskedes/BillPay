/**
 * EXHAUSTIVE PESAPAL DEBUGGER
 * Tests both Sandbox and Live environments with all key/secret variations.
 */

const ENDPOINTS = {
  sandbox: "https://cybqa.pesapal.com/pesapalv3/api/Auth/RequestToken",
  live: "https://pay.pesapal.com/v3/api/Auth/RequestToken"
};

const keyVars = [
  "T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh", // Capital I (Most likely)
  "T/Gqoz0dgjACfRlRKaRuELc2xPiNuPQh", // small l
  "T/Gqoz0dgjACfR1RKaRuELc2xPiNuPQh"  // Number 1
];

const secretVars = [
  "/FTarFitG8dpxO98PY1Hhz9KI5w=", // Capital I (Most likely)
  "/FTarFitG8dpxO98PY1Hhz9Kl5w="  // small l (In Kl5w)
];

async function startDebug() {
  console.log("🚀 Starting Exhaustive Pesapal Debug...\n");

  for (const [envName, url] of Object.entries(ENDPOINTS)) {
    console.log(`--- Testing [${envName.toUpperCase()}] Environment ---`);
    
    for (const k of keyVars) {
      for (const s of secretVars) {
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ consumer_key: k, consumer_secret: s })
          });
          
          const data = await res.json();
          
          if (data.token) {
            console.log(`\n✅ FOUND WORKING COMBINATION!`);
            console.log(`   Environment: ${envName}`);
            console.log(`   Key: ${k}`);
            console.log(`   Secret: ${s}`);
            process.exit(0);
          } else {
            process.stdout.write("."); // Progress dot
          }
        } catch (e) {
          process.stdout.write("x");
        }
      }
    }
    console.log("\n");
  }

  console.log("😭 ERROR: Still no matches found.");
  console.log("Advice: If you just created the account, sometimes Pesapal takes 30-60 minutes to activate the keys.");
}

startDebug();
