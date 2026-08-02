# Lumina Domain & Email Setup

> Comprehensive documentation covering domain registration, DNS configuration,
> email infrastructure (deSEC + Resend), and the in-app email service integration.

---

## Table of Contents

1. [Domain Architecture](#1-domain-architecture)
2. [DigitalPlat Domain Registration](#2-digitalplat-domain-registration)
3. [deSEC DNS Management](#3-desec-dns-management)
4. [DNS Records Reference](#4-dns-records-reference)
5. [Resend Email Integration](#5-resend-email-integration)
6. [Email Service Implementation](#6-email-service-implementation)
7. [Environment Variables](#7-environment-variables)
8. [Usage Examples](#8-usage-examples)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Domain Architecture

### Domains Overview

| Domain | Status | Purpose | DNS Provider |
|---|---|---|---|
| `lumina.qd.je` | ✅ Active | Main Lumina website (Next.js + Supabase) | deSEC |
| `axofeeds.qd.je` | ✅ Active | External content feeds service | deSEC |
| `nusicupload.qd.je` | ❌ Pending | Music upload service (not yet connected) | — |

### Infrastructure Flow

```
User Browser
    │
    ▼
lumina.qd.je (DigitalPlat registry)
    │
    ▼  Nameservers: ns1.desec.io / ns2.desec.org
deSEC (DNS provider)
    │
    ├── A  @        → 76.76.21.21        ──┐
    ├── CNAME www   → cname.vercel-dns.com ─┤──▶ Vercel (Next.js app)
    │                                        │
    ├── MX  @       → inbound-smtp.eu-west-1.amazonaws.com ──┐
    ├── TXT @       → SPF include:amazonses.com              │
    ├── TXT _dmarc  → DMARC quarantine policy                ├──▶ Amazon SES
    ├── TXT send    → SPF include:amazonses.com              │
    ├── MX  send    → feedback-smtp.eu-west-1.amazonses.com ─┘
    │                                                       
    └── TXT resend._domainkey → DKIM public key ──────────────▶ Resend
                                                                   │
                                                                   └──▶ Email delivery
                                                                       (support, billing,
                                                                        notifications)
```

---

## 2. DigitalPlat Domain Registration

### What is DigitalPlat?

[DigitalPlat](https://dash.domain.digitalplat.org) is a free domain registrar that
provides `.qd.je` and other TLDs. It acts as the **domain registry** — it controls
where the domain's nameservers point.

### Key Concepts

- **Registry** (DigitalPlat): Who owns the domain, where NS records point
- **DNS Provider** (deSEC): Where the actual DNS records (A, CNAME, MX, TXT) live
- **Hosting** (Vercel): Where the application code runs
- **Email** (Resend + SES): Where emails are sent from

### Changing Nameservers in DigitalPlat

1. Go to **Domain List** → select your domain
2. Click **Nameservers** tab
3. Set NS1 and NS2 to your DNS provider (e.g., `ns1.desec.io`, `ns2.desec.org`)
4. Clear NS3–NS8
5. Click **Update nameservers**
6. Wait a few minutes for propagation

> ⚠️ The DigitalPlat UI may reorder nameservers after saving — this is cosmetic.
> Both NS values are stored correctly.

### Domain Limits

deSEC free tier has a **domain limit** (typically 1–2 domains). To add more:
- Email [support@desec.io](mailto:support@desec.io) to request an increase
- Or upgrade to a paid deSEC plan

---

## 3. deSEC DNS Management

### What is deSEC?

[deSEC](https://desec.io) is a free DNS hosting service with full API support.
It handles all DNS record resolution for the domain once nameservers point to it.

### API Reference

**Base URL:** `https://desec.io/api/v1/`
**Auth:** `Authorization: Token <your-api-token>`

#### Create a Domain
```bash
curl -X POST "https://desec.io/api/v1/domains/" \
  -H "Authorization: Token YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "lumina.qd.je"}'
```

#### List All Domains
```bash
curl -X GET "https://desec.io/api/v1/domains/" \
  -H "Authorization: Token YOUR_TOKEN"
```

#### Get DNS Records
```bash
curl -X GET "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token YOUR_TOKEN"
```

#### Create / Update DNS Records (idempotent PUT)
```bash
curl -X PUT "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {"subname": "www", "type": "CNAME", "records": ["cname.vercel-dns.com."], "ttl": 3600}
  ]'
```

> **`subname`**: `""` for the apex (root domain), `"www"` for subdomain, `"_dmarc"` etc.
> **`records`**: Array of values. MX and CNAME values must end with a dot (`.`).
> **`ttl`**: Time-to-live in seconds (3600 = 1 hour).

#### Delete a Record
```bash
curl -X DELETE "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/" \
  -H "Authorization: Token YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[{"subname": "", "type": "A"}]'
```

### Generating an API Token

1. Log into [desec.io](https://desec.io)
2. Go to Account → API Tokens
3. Create a new token
4. ⚠️ The secret is shown **only once** — save it immediately

---

## 4. DNS Records Reference

### Current `lumina.qd.je` Records

| Type | Subname | Value | Purpose |
|---|---|---|---|
| **A** | `@` | `76.76.21.21` | Vercel anycast IP (apex) |
| **CNAME** | `www` | `cname.vercel-dns.com` | Vercel hosting (www subdomain) |
| **MX** | `@` | `9 inbound-smtp.eu-west-1.amazonaws.com` | Amazon SES inbound mail |
| **MX** | `send` | `10 feedback-smtp.eu-west-1.amazonses.com` | Amazon SES feedback loop |
| **TXT** | `@` | `"v=spf1 include:amazonses.com ~all"` | SPF — authorizes SES to send |
| **TXT** | `send` | `"v=spf1 include:amazonses.com ~all"` | SPF for feedback subdomain |
| **TXT** | `_dmarc` | `"v=DMARC1; p=quarantine; sp=quarantine; rua=mailto:maskedes233@gmail.com; ..."` | DMARC policy |
| **TXT** | `resend._domainkey` | `"p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCz..."` | Resend DKIM public key |
| **NS** | `@` | `ns1.desec.io` / `ns2.desec.org` | Delegation to deSEC |

### What Each Record Does

- **A Record**: Maps the domain name to an IP address. `76.76.21.21` is Vercel's
  anycast IP that routes to your Next.js deployment.
  
- **CNAME**: Alias from `www.lumina.qd.je` to `cname.vercel-dns.com` (Vercel's
  canonical name). This lets `www` subdomain resolve to the same app.

- **MX Records**: Mail Exchange — tells other mail servers where to deliver email.
  These point to Amazon SES's inbound SMTP endpoints.

- **SPF (TXT)**: Sender Policy Framework — authorizes Amazon SES to send email
  on behalf of the domain. Prevents spoofing.

- **DMARC (TXT)**: Domain-based Message Authentication — tells receiving mail
  servers what to do if SPF/DKIM checks fail. Set to `quarantine` (send to spam).

- **DKIM (TXT)**: DomainKeys Identified Mail — cryptographic signature that
  verifies email integrity. The `resend._domainkey` record is provided by Resend.

---

## 5. Resend Email Integration

### What is Resend?

[Resend](https://resend.com) is an email API service built on top of Amazon SES.
It provides:
- Simple REST API for sending emails
- DKIM signing for authentication
- Built-in email templates
- Delivery analytics

### Adding a Domain to Resend

**API call:**
```bash
curl -X POST "https://api.resend.com/domains" \
  -H "Authorization: Bearer re_..." \
  -H "Content-Type: application/json" \
  -d '{"name": "lumina.qd.je"}'
```

**Response** includes the DKIM DNS record that must be added to deSEC:
```json
{
  "object": "domain",
  "id": "371f2fe7-...",
  "name": "lumina.qd.je",
  "status": "not_started",
  "records": [
    {
      "record": "DKIM",
      "name": "resend._domainkey.lumina",
      "value": "p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCz...",
      "type": "TXT",
      "status": "not_started"
    },
    {
      "record": "SPF",
      "name": "send.lumina",
      "type": "MX",
      "value": "feedback-smtp.us-east-1.amazonses.com",
      "priority": 10
    },
    {
      "record": "SPF",
      "name": "send.lumina",
      "value": "v=spf1 include:amazonses.com ~all",
      "type": "TXT"
    }
  ],
  "region": "us-east-1"
}
```

### Verifying the Domain

After adding the DKIM TXT record to deSEC DNS, trigger verification:
```bash
curl -X POST "https://api.resend.com/domains/<DOMAIN_ID>/verify" \
  -H "Authorization: Bearer re_..."
```

The status will stay `"pending"` until DNS propagation completes (minutes to hours).

### Sending an Email via Resend API

```bash
curl -X POST "https://api.resend.com/emails" \
  -H "Authorization: Bearer re_..." \
  -H "Content-Type: application/json" \
  -d '{
    "from": "Lumina Support <support@lumina.qd.je>",
    "to": ["user@example.com"],
    "subject": "Hello from Lumina!",
    "html": "<p>Welcome to Lumina 🎉</p>"
  }'
```

---

## 6. Email Service Implementation

### Architecture

The email system has **three layers** — each for a different use case:

```
┌──────────────────────────────────────────────────────────┐
│                    Client (Browser)                       │
│  src/lib/email.ts  ← import & use functions               │
│                                                           │
│  e.g.: sendContactEmail({ contactName, message })         │
└───────────────────────┬──────────────────────────────────┘
                        │
                        ▼
┌──────────────────────────────────────────────────────────┐
│           Supabase Edge Function                          │
│  supabase/functions/send-email/index.ts                   │
│                                                           │
│  - Authenticated via user session                         │
│  - Calls Resend API                                       │
│  - Supports templates (contact, payment, welcome)         │
└───────────────────────┬──────────────────────────────────┘
                        │
                        ▼
┌──────────────────────────────────────────────────────────┐
│              Alternative: Next.js API Route               │
│  src/app/api/send-email/route.ts                          │
│                                                           │
│  - Can be called from server-side code                    │
│  - Same template support                                  │
│  - Useful for webhook-triggered emails                    │
└───────────────────────┬──────────────────────────────────┘
                        │
                        ▼
┌──────────────────────────────────────────────────────────┐
│                    Resend API                              │
│  https://api.resend.com/emails                             │
│                                                           │
│  - Handles DKIM signing                                   │
│  - Routes via Amazon SES                                  │
│  - Delivers to recipient inbox                            │
└──────────────────────────────────────────────────────────┘
```

### File Reference

| File | Purpose |
|---|---|
| `src/lib/email.ts` | Client-side email service (import in components) |
| `src/app/api/send-email/route.ts` | Next.js API route (server-side) |
| `supabase/functions/send-email/index.ts` | Supabase Edge Function (authenticated calls) |
| `server/.env.example` | Environment variable template |

### Available Email Functions (client-side)

All in `src/lib/email.ts`:

```typescript
import {
  sendEmail,
  sendContactEmail,
  sendPaymentEmail,
  sendWelcomeEmail,
} from '@/lib/email';

// Custom email with full control
await sendEmail({
  to: 'user@example.com',
  subject: 'Custom Subject',
  html: '<p>Custom HTML content</p>',
  fromName: 'Lumina Team',
});

// Contact form notification (sends to support@lumina.qd.je)
await sendContactEmail({
  contactName: 'John Doe',
  contactEmail: 'john@example.com',
  message: 'I have a question about billing...',
});

// Payment receipt
await sendPaymentEmail(
  { userName: 'John', amount: 19000, currency: 'UGX' },
  'john@example.com'
);

// Welcome new user
await sendWelcomeEmail(
  { userName: 'John' },
  'john@example.com'
);
```

### Backend Email (server-side via Next.js API)

```typescript
// Direct HTTP call from server code
const res = await fetch('https://lumina.qd.je/api/send-email', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    to: 'user@example.com',
    template: 'welcome',
    userName: 'John',
  }),
});
```

---

## 7. Environment Variables

Add these to your `.env.local` (frontend) and `server/.env` (backend):

```env
# ── Resend ───────────────────────────────────────────────────────────────
RESEND_API_KEY=re_igBku1nH_ApkqF331nqENQaaQYKWD6HVK
RESEND_DOMAIN=lumina.qd.je
RESEND_FROM_EMAIL=support@lumina.qd.je
RESEND_FROM_NAME=Lumina

# ── Supabase (already configured) ────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://qpcajgjkqdgwonazgcpu.supabase.co
SUPABASE_URL=https://qpcajgjkqdgwonazgcpu.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# ── Environment ──────────────────────────────────────────────────────────
NODE_ENV=development
```

For Supabase Edge Functions, set these via:
```bash
supabase secrets set RESEND_API_KEY=re_igBku1nH_ApkqF331nqENQaaQYKWD6HVK
supabase secrets set RESEND_FROM_EMAIL=support@lumina.qd.je
supabase secrets set RESEND_FROM_NAME=Lumina
```

---

## 8. Usage Examples

### Example 1: Contact Form Submission

**Component** (`src/app/contact/page.tsx`):
```tsx
'use client';
import { useState } from 'react';
import { sendContactEmail } from '@/lib/email';

export default function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    const result = await sendContactEmail({
      contactName: form.name,
      contactEmail: form.email,
      message: form.message,
    });
    setStatus(result.success ? 'sent' : 'error');
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* form fields */}
      <button type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending...' : 'Send Message'}
      </button>
      {status === 'sent' && <p>✅ Message sent! We'll get back to you shortly.</p>}
      {status === 'error' && <p>❌ Failed to send. Please try again.</p>}
    </form>
  );
}
```

### Example 2: Welcome Email on Registration

In your auth callback / registration flow:
```typescript
import { supabase } from '@/lib/supabase';
import { sendWelcomeEmail } from '@/lib/email';

// After successful sign-up
const { data: { user } } = await supabase.auth.signUp({ email, password });

if (user) {
  await sendWelcomeEmail(
    { userName: user.email?.split('@')[0] || 'Member' },
    user.email!
  );
}
```

### Example 3: Payment Confirmation (from webhook)

In the Pesapal webhook handler (`supabase/functions/pesapal-webhook/index.ts`):
```typescript
// After payment is confirmed
await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${supabaseServiceKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    to: userEmail,
    template: 'payment',
    userName: profile.username || 'Member',
    amount: transaction.amount,
    currency: transaction.currency,
  }),
});
```

---

## 9. Troubleshooting

### DNS Issues

| Symptom | Likely Cause | Fix |
|---|---|---|
| Domain not resolving | Nameservers not updated | Check DigitalPlat NS records → deSEC |
| A record not working | Wrong IP or TTL | Verify A record: `76.76.21.21` |
| www not working | Missing CNAME | Check `www` CNAME → `cname.vercel-dns.com` |
| Email not sending | DKIM/SPF misconfigured | Verify TXT records in deSEC |

### DNS Propagation Check

```bash
# Check nameservers
nslookup -type=NS lumina.qd.je

# Check A record
nslookup lumina.qd.je

# Check MX records
nslookup -type=MX lumina.qd.je

# Check TXT records (SPF, DKIM, DMARC)
nslookup -type=TXT lumina.qd.je
nslookup -type=TXT _dmarc.lumina.qd.je
nslookup -type=TXT resend._domainkey.lumina.qd.je
```

### Resend Email Issues

| Symptom | Likely Cause | Fix |
|---|---|---|
| Resend domain "pending" | DNS not propagated yet | Wait (up to 48h) or verify DNS records |
| Resend verification fails | DKIM record missing/wrong | Re-add DKIM TXT in deSEC |
| Emails going to spam | Missing SPF or DMARC | Verify SPF + DMARC records |
| "Domain not verified" error | Domain not added to Resend | Add domain via API or dashboard |

### deSEC API Issues

| Error | Cause | Fix |
|---|---|---|
| `401 Unauthorized` | Invalid token | Generate new token from deSEC dashboard |
| `403 Domain limit exceeded` | Free tier limit reached | Contact support@desec.io for increase |
| `400 JSON parse error` | Invalid JSON payload | Use proper JSON (double quotes, no trailing comma) |
| `404 Not found` | Wrong endpoint or domain | Check domain name and API path |

### Sending Limits (Resend Free Tier)

- **100 emails/day** on the free plan
- **Max 50 recipients per email**
- Emails are signed with DKIM automatically

---

## Appendix: API Keys & Credentials

### Active Keys

| Service | Key / Token | Created | Notes |
|---|---|---|---|
| deSEC API Token | `KFFHrA5v...UQ4f` | 2026-07-05 | Can view domains |
| deSEC API Token | `YqUrm4XZ...fcXAS` | 2026-07-05 | Can manage domains |
| Resend API Key | `re_igBku1nH...6HVK` | 2026-07-05 | Can send emails + manage domains |

### Important URLs

| Resource | URL |
|---|---|
| DigitalPlat Dashboard | https://dash.domain.digitalplat.org |
| deSEC API | https://desec.io/api/v1/ |
| Resend API | https://api.resend.com |
| Lumina Website | https://lumina.qd.je |
| Supabase Dashboard | https://supabase.com/dashboard/project/qpcajgjkqdgwonazgcpu |

---

> **Last Updated:** 2026-07-06
> **Author:** Lumina DevOps
