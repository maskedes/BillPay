const keyBase = "T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh";
const secretBase = "/FTarFitG8dpxO98PY1Hhz9KI5w=";

const keyVariations = [
  keyBase,
  keyBase.replace("RIRK", "RlRK"),
  keyBase.replace("RIRK", "RlRk"),
  keyBase.replace("RIRK", "RlrK")
];

const secretVariations = [
  secretBase,
  secretBase.replace("KI5w", "Kl5w"),
  secretBase.replace("KI5w", "K15w")
];

async function bruteForce() {
  const url = "https://pay.pesapal.com/v3/api/Auth/RequestToken";
  console.log("Brute forcing character variations on Live URL...");

  for (const k of keyVariations) {
    for (const s of secretVariations) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ consumer_key: k, consumer_secret: s })
        });
        const data = await res.json();
        if (data.token) {
          console.log(`✅ SUCCESS! Found working combo.`);
          console.log(`Key: ${k}\nSecret: ${s}`);
          return;
        }
      } catch (e) {}
    }
  }
  console.log("❌ Still no luck. The keys in the image might be invalid or the account is pending activation.");
}

bruteForce();
