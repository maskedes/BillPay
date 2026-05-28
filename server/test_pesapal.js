/**
 * SECURE PESAPAL KEY TESTER
 * Run this to verify if your keys are valid before uploading to Vercel.
 */
const PESAPAL_URL = 'https://cybqa.pesapal.com/pesapalv3/api/Auth/RequestToken';

const keys = [
  { name: 'Option A (RIR - Capital I)', key: 'T/Gqoz0dgjACfRIRKaRuELc2xPiNuPQh' },
  { name: 'Option B (RlR - small L)', key: 'T/Gqoz0dgjACfRlRKaRuELc2xPiNuPQh' },
  { name: 'Option C (R1R - Number 1)', key: 'T/Gqoz0dgjACfR1RKaRuELc2xPiNuPQh' }
];

const SECRET = '/FTarFitG8dpxO98PY1Hhz9KI5w=';

async function testKeys() {
  console.log('Testing Pesapal Keys...\n');
  
  for (const { name, key } of keys) {
    try {
      const response = await fetch(PESAPAL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ consumer_key: key, consumer_secret: SECRET })
      });
      
      const data = await response.json();
      
      if (data.token) {
        console.log(`✅ SUCCESS: ${name} is the correct key!`);
        console.log(`   Use this key: ${key}`);
        return;
      } else {
        console.log(`❌ FAILED: ${name}`);
      }
    } catch (e) {
      console.log(`❌ ERROR: ${name} - ${e.message}`);
    }
  }
  
  console.log('\n😭 None of the keys worked. Please check the email for the exact characters.');
}

testKeys();
