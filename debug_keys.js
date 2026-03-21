const KEYS = ["T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh", "T/GqozodgjACfRIRKaRuELc2xPiNuPQh", "T/GqozOdgjACfRIRKaRuELc2xPiNuPQh"];
const SECRETS = ["/FTarFitG8dpxO98PY1Hhz9KI5w=", "/FTarFitG8dpx098PY1Hhz9KI5w="];
const ENVS = [
  { name: "Live", url: "https://pay.pesapal.com/v3" },
  { name: "Sandbox", url: "https://cybqa.pesapal.com/pesapalv3" }
];

async function findWorkingKeys() {
  for (const env of ENVS) {
    console.log(`Checking ${env.name}...`);
    for (const key of KEYS) {
      for (const secret of SECRETS) {
        try {
          const res = await fetch(`${env.url}/api/Auth/RequestToken`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ consumer_key: key, consumer_secret: secret })
          });
          const data = await res.json();
          if (data.token) {
            console.log(`\n✅ FOUND WORKING COMBINATION!`);
            console.log(`Environment: ${env.name}`);
            console.log(`Key: ${key}`);
            console.log(`Secret: ${secret}`);
            return;
          }
        } catch (e) {}
      }
    }
  }
  console.log("\n❌ No combination worked. Please check if your account is activated in the Pesapal dashboard.");
}

findWorkingKeys();
