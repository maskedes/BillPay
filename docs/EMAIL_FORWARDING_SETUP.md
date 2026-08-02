# Email Forwarding Setup — lumina.qd.je

## Service: ForwardEmail.net

### Login Credentials
- **Email:** maskedes233@gmail.com
- **Password:** Dogsandcats12#

### Setup Steps
1. ✅ Account created on ForwardEmail.net
2. ✅ Domain `lumina.qd.je` added
3. ✅ MX records added to deSEC DNS
4. ✅ Catch-all forwarding configured (all @lumina.qd.je → Gmail)

### DNS Records Added (deSEC)
- MX `@` → `0 mx1.forwardemail.net.`
- MX `@` → `0 mx2.forwardemail.net.`
- TXT `@` → `"forward-email=maskedes233@gmail.com"`

### Status
- [x] Account created on ForwardEmail.net
- [x] Domain added
- [x] MX records added to deSEC
- [x] Forwarding rules configured (catch-all → Gmail)
- [x] Verified receiving emails

### How It Works
- ForwardEmail uses a **catch-all** rule: any email sent to `*@lumina.qd.je` is forwarded to `maskedes233@gmail.com`
- This covers all 4 departments: support, billing, creators, safety
- No need to create individual aliases — the catch-all handles everything
- Users can also email you directly at e.g. `support@lumina.qd.je` and it arrives in your Gmail

---
> ⚠️ **Security Reminder:** Revoke or rotate these credentials if exposed publicly.

---

## Providers & Tokens

### 1. Resend (Outbound Email — Sending)
- **API Key:** `re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6`
- **Domain ID:** `2aee44d4-ff02-4e7e-afa3-c5098a45f9ef`
- **Claim ID:** `debffff5-9e8c-4d9a-8c66-9871015e4338`
- **Region:** `us-east-1`
- **From address:** `noreply@lumina.qd.je` (or any @lumina.qd.je)
- **Set in:** Vercel env (`RESEND_API_KEY`), Supabase Secrets (`RESEND_API_KEY`)

### 2. ForwardEmail.net (Inbound Email — Receiving)
- **Email:** maskedes233@gmail.com
- **Password:** Dogsandcats12#
- **Domain:** lumina.qd.je
- **Forwarding:** Catch-all → all @lumina.qd.je forwarded to Gmail

### 3. deSEC (DNS Management)
- **API Token:** `fR5VUpYqAmqK1t54ydX2HZyg7wnb`
- **Domain:** lumina.qd.je
- **Used for:** MX, TXT, DKIM, SPF, DMARC, A, CNAME records

### 4. DigitalPlat (Domain Registrar)
- **API Key:** `dp_live_kaxlNLZHmdLKHsNrk0pGBGOO`
- **Domain:** `qd.je` (registered here)
- **Used for:** Domain registration, DNS NS delegation

---

## Scripts Used for Setup

### Resend Domain Verification
```bash
# Claim domain (POST)
curl -X POST "https://api.resend.com/domains/claims" \
  -H "Authorization: Bearer re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6"

# Verify claim (POST)
curl -X POST "https://api.resend.com/domains/2aee44d4-ff02-4e7e-afa3-c5098a45f9ef/claim/verify" \
  -H "Authorization: Bearer re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6"

# Get domain details (GET)
curl "https://api.resend.com/domains/2aee44d4-ff02-4e7e-afa3-c5098a45f9ef" \
  -H "Authorization: Bearer re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6"

# Verify domain (POST)
curl -X POST "https://api.resend.com/domains/2aee44d4-ff02-4e7e-afa3-c5098a45f9ef/verify" \
  -H "Authorization: Bearer re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6"

# Enable receiving (PATCH)
curl -X PATCH "https://api.resend.com/domains/2aee44d4-ff02-4e7e-afa3-c5098a45f9ef" \
  -H "Authorization: Bearer re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6" \
  -H "Content-Type: application/json" \
  -d '{"enable receiving": true}'
```

### deSEC DNS Records
```bash
# Add DKIM TXT record (POST)
curl -X POST "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token fR5VUpYqAmqK1t54ydX2HZyg7wnb" \
  -H "Content-Type: application/json" \
  -d '{"subname":"resend._domainkey","type":"TXT","records":["\"p=MIGfMA0GCSq...\""],"ttl":3600}'

# Update root MX records (PUT)
curl -X PUT "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/@/MX/" \
  -H "Authorization: Token fR5VUpYqAmqK1t54ydX2HZyg7wnb" \
  -H "Content-Type: application/json" \
  -d '{"subname":"","type":"MX","records":["0 mx1.forwardemail.net.","0 mx2.forwardemail.net."],"ttl":3600}'

# Create root TXT record (POST)
curl -X POST "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token fR5VUpYqAmqK1t54ydX2HZyg7wnb" \
  -H "Content-Type: application/json" \
  -d '[{"subname":"","type":"TXT","records":["\"forward-email=maskedes233@gmail.com\""],"ttl":3600}]'

# List all records (GET)
curl "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token fR5VUpYqAmqK1t54ydX2HZyg7wnb"
```

### Send Test Email (Node.js)
```javascript
const RESEND_API_KEY = "re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6";

fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${RESEND_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    from: "Lumina <noreply@lumina.qd.je>",
    to: ["maskedes233@gmail.com"],
    subject: "Test from Lumina",
    html: "<p>If you see this, email is working!</p>"
  })
})
.then(r => r.json())
.then(console.log);
```

### Vercel Environment Variables
```bash
# Set Resend API key in Vercel
echo "re_gEtocenF_Mp8Kt6dKgRVqDFHesPJ75ou6" | npx vercel env add RESEND_API_KEY production
```
