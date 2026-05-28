const axios = require('axios');
const fs = require('fs');

// Simple parser for .env.local
const envFile = fs.readFileSync('.env.local', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) env[key.trim()] = value.trim();
});

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

async function listAttachments() {
  try {
    const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
      action: 'list-objects',
      bucketType: 'attachment'
    }, {
      headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` }
    });
    console.log('Attachment Bucket Contents:', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.error('Error:', err.response?.data || err.message);
  }
}

listAttachments();
