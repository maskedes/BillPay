# 📧 Zoho Mail Setup — lumina.qd.je

**Complete provisioning documentation for Zoho Mail on `lumina.qd.je`**
*Date: August 2, 2026*

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Domain Information](#domain-information)
3. [Zoho Accounts Created](#zoho-accounts-created)
4. [DNS Records Provisioned](#dns-records-provisioned)
5. [DNS Provider Setup (DigitalPlat)](#dns-provider-setup-digitalplat)
6. [Step-by-Step Process](#step-by-step-process)
7. [Scripts & Tools Used](#scripts--tools-used)
8. [Troubleshooting & Fixes](#troubleshooting--fixes)
9. [Current Status](#current-status)
10. [Next Steps](#next-steps)

---

## Overview

Set up **Zoho Mail** for the domain `lumina.qd.je` with professional department email addresses. The domain uses **DigitalPlat** as its DNS provider (nameservers delegated to `dns1.digitalplat.org` / `dns2.digitalplat.org`).

**Goal:** Enable sending and receiving emails via Zoho Mail for `@lumina.qd.je` addresses.

---

## Domain Information

| Field | Value |
|---|---|
| **Domain** | `lumina.qd.je` |
| **Registrar** | (parent domain: `qd.je`) |
| **DNS Provider** | DigitalPlat |
| **Nameservers** | `dns1.digitalplat.org`, `dns2.digitalplat.org` |
| **Zone File** | `lumina.qd.je` (delegated subdomain) |
| **Zoho Admin Console** | [mailadmin.zoho.com](https://mailadmin.zoho.com/cpanel/home.do#domains/lumina.qd.je) |

---

## Zoho Accounts Created

### Department Email Addresses

| Email | Password | Purpose |
|---|---|---|
| `support@lumina.qd.je` | `Dogsandcats12#` | General support inquiries |
| `billing@lumina.qd.je` | `Billing@Lumina2025!` | Billing & payments |
| `creators@lumina.qd.je` | `Creators@Lumina2025!` | Creator relations |
| `safety@lumina.qd.je` | `Safety@Lumina2025!` | Content safety & moderation |

### Admin Account

| Email | Role |
|---|---|
| `maskedes@lumina.qd.je` | Organization admin / super admin |

> ⚠️ **Security Note:** Change all default passwords after first login. Enable 2FA on the admin account.
> 📝 **Note:** The `support@` account uses a different password pattern (`Dogsandcats12#`) from the other departments.

---

## DNS Records Provisioned

All DNS records were added via the **DigitalPlat API** to the `lumina.qd.je` zone.

### MX Records (Mail Exchanger)

| Priority | Value | Purpose |
|---|---|---|
| 10 | `mx.zoho.com.` | Primary mail server |
| 20 | `mx2.zoho.com.` | Secondary mail server |
| 50 | `mx3.zoho.com.` | Tertiary mail server |

### SPF Record (Sender Policy Framework)

| Type | Host | Value |
|---|---|---|
| TXT | `@` (root) | `v=spf1 include:zohomail.com ~all` |

> ✅ **Verified by Zoho** — Confirms Zoho is authorized to send mail on behalf of `lumina.qd.je`.

### DKIM Record (DomainKeys Identified Mail)

| Type | Host | Value |
|---|---|---|
| TXT | `zmail._domainkey` | `v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC0sJJOVo42L0zj5f7ZJF5jQopwQbBvLRo+NGmUgPrrdLrcUG14T5s1hXLohj3jtG8YL8r7jdZukthybqV3H4WGt4KB3+6/oekPGwVfVrAsg4I1AiNGIeLaaWVQVfxRSN1AdUk2gVkncKuGvta+REbal6oul+Azpr7S02Je+8Ee2QIDAQAB` |

> ⏳ **Pending verification** — DNS propagation may take 30-40 minutes.

### DMARC Record (Domain-based Message Authentication)

| Type | Host | Value |
|---|---|---|
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; sp=quarantine; rua=mailto:maskedes@lumina.qd.je; ruf=mailto:maskedes@lumina.qd.je;` |

> Policy: `quarantine` — Failed emails are quarantined (sent to spam). Reports sent to `maskedes@lumina.qd.je`.

### NS Records (Nameservers)

| Type | Value |
|---|---|
| NS | `dns1.digitalplat.org.` |
| NS | `dns2.digitalplat.org.` |

### Summary

| Record Type | Count | Status |
|---|---|---|
| MX | 3 | ✅ Propagated |
| TXT (SPF) | 1 | ✅ Verified by Zoho |
| TXT (DKIM) | 1 | ⏳ Propagating |
| TXT (DMARC) | 1 | ✅ Added |
| NS | 2 | ✅ Active |
| **Total** | **8** | |

---

## DNS Provider Setup (DigitalPlat)

### API Credentials

| Field | Value |
|---|---|
| **API Base URL** | `https://domain-api.digitalplat.org/api/v1` |
| **Auth Header** | `Authorization: Bearer dp_live_9wygvjvPNygs8xYyj2rcGtvn` |
| **Idempotency** | `Idempotency-Key: <UUID>` (required for write operations) |

### Key API Endpoints

```
GET    /domains/lumina.qd.je/dns              → Zone status & metadata
GET    /domains/lumina.qd.je/dns/records      → List all DNS records
POST   /domains/lumina.qd.je/dns/records      → Create new DNS record
PATCH  /domains/lumina.qd.je/dns/records/{id} → Update existing record
DELETE /domains/lumina.qd.je/dns/records/{id} → Delete record
POST   /domains/lumina.qd.je/dns/enable       → Re-enable zone (if failed)
```

### Zone Status

| Field | Value |
|---|---|
| **Status** | `active` |
| **Serial (Primary)** | `2026080247` |
| **Serial (Secondary)** | `2026080247` |
| **Generation** | `34/34` (applied/generation) |

> Zone must be in `active` status with matching primary/secondary serials for DNS writes to succeed.

---

## Step-by-Step Process

### Phase 1: Zoho Mail Organization Setup

1. **Log in to Zoho Mail Admin Console**
   - URL: `https://mailadmin.zoho.com`
   - Account: `maskedes@lumina.qd.je`

2. **Add Domain**
   - Navigate to: `Domains` → `Add Domain`
   - Enter domain: `lumina.qd.je`
   - Verify domain ownership (TXT record or other method)

3. **Create Department Email Accounts**
   - Navigate to: `Users` → `Add User`
   - Created 4 department accounts:
     - `support@lumina.qd.je`
     - `billing@lumina.qd.je`
     - `creators@lumina.qd.je`
     - `safety@lumina.qd.je`

4. **Note DNS Configuration Values**
   - Zoho provides MX, SPF, DKIM, and DMARC values that must be added to DNS

### Phase 2: DNS Record Configuration

5. **Add MX Records via DigitalPlat API**
   - Created 3 MX records with priorities 10, 20, 50
   - Used `@` as the host (zone root)
   - Values: `mx.zoho.com.`, `mx2.zoho.com.`, `mx3.zoho.com.`
   - **Critical:** Values must end with a trailing dot (`.`) to prevent the zone origin from being appended

6. **Add SPF Record**
   - TXT record at `@` (root)
   - Value: `v=spf1 include:zohomail.com ~all`
   - Verified successfully by Zoho ✅

7. **Add DMARC Record**
   - TXT record at `_dmarc`
   - Value: `v=DMARC1; p=quarantine; sp=quarantine; rua=mailto:maskedes@lumina.qd.je; ruf=mailto:maskedes@lumina.qd.je;`

8. **Add DKIM Record**
   - TXT record at `zmail._domainkey`
   - Value: Full DKIM public key from Zoho (2048-bit RSA)
   - Created with 202 status code

### Phase 3: Verification

9. **Verify SPF in Zoho** — ✅ Passed
10. **Verify MX in Zoho** — ⏳ Pending (DNS propagation)
11. **Verify DKIM in Zoho** — ⏳ Pending (DNS propagation, typically 30-40 min)
12. **Verify DMARC in Zoho** — Check DMARC page in Admin Console

### Phase 4: Testing

13. **Send test email** from `support@lumina.qd.je` to an external address
14. **Receive test email** by sending to `support@lumina.qd.je` from an external address
15. **Check email headers** to confirm SPF, DKIM, and DMARC pass

---

## Scripts & Tools Used

### Zoho API Helper — `src/lib/zho.ts`

```typescript
// Functions available:
getAccessToken()        // Get current access token
refreshAccessToken()    // Refresh OAuth token using refresh_token
getMailboxes()          // List all mailboxes
getMessages()           // Get messages from a mailbox
getMessage()            // Get single message details
sendEmail()             // Send an email
getUnreadCount()        // Get unread message count
```

### OAuth Callback — `src/app/api/zoho/callback/route.ts`

Handles the OAuth 2.0 callback flow for exchanging authorization codes for access/refresh tokens.

### Environment Variables (`.env.local`)

```env
ZOHO_CLIENT_ID=...
ZOHO_CLIENT_SECRET=...
ZOHO_REDIRECT_URI=...
ZOHO_REFRESH_TOKEN=...
ZOHO_ACCESS_TOKEN=...
```

### DigitalPlat DNS Scripts

#### Add DNS Record (PowerShell)

```powershell
# Generic DNS record creation
$body = @{
    type = "TXT"
    name = "@"            # Use "@" for zone root
    value = "v=spf1 include:zohomail.com ~all"
} | ConvertTo-Json

$id = [guid]::NewGuid().ToString()

Invoke-WebRequest `
  -Uri "https://domain-api.digitalplat.org/api/v1/domains/lumina.qd.je/dns/records" `
  -Method POST `
  -Headers @{
    "Content-Type" = "application/json"
    "Authorization" = "Bearer dp_live_9wygvjvPNygs8xYyj2rcGtvn"
    "Idempotency-Key" = $id
  } `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) `
  -UseBasicParsing
```

#### List All DNS Records

```powershell
Invoke-RestMethod `
  -Uri "https://domain-api.digitalplat.org/api/v1/domains/lumina.qd.je/dns/records" `
  -Headers @{"Authorization" = "Bearer dp_live_9wygvjvPNygs8xYyj2rcGtvn"} `
  -TimeoutSec 15
```

#### Check Zone Status

```powershell
Invoke-RestMethod `
  -Uri "https://domain-api.digitalplat.org/api/v1/domains/lumina.qd.je/dns" `
  -Headers @{"Authorization" = "Bearer dp_live_9wygvjvPNygs8xYyj2rcGtvn"} `
  -TimeoutSec 15
```

#### Re-enable Zone (if status is "failed")

```powershell
Invoke-WebRequest `
  -Uri "https://domain-api.digitalplat.org/api/v1/domains/lumina.qd.je/dns/enable" `
  -Method POST `
  -Headers @{
    "Authorization" = "Bearer dp_live_9wygvjvPNygs8xYyj2rcGtvn"
    "Idempotency-Key" = [guid]::NewGuid().ToString()
  } `
  -UseBasicParsing
```

#### DKIM Record Body File — `dkim_body.json`

```json
{
  "type": "TXT",
  "name": "zmail._domainkey",
  "value": "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC0sJJOVo42L0zj5f7ZJF5jQopwQbBvLRo+NGmUgPrrdLrcUG14T5s1hXLohj3jtG8YL8r7jdZukthybqV3H4WGt4KB3+6/oekPGwVfVrAsg4I1AiNGIeLaaWVQVfxRSN1AdUk2gVkncKuGvta+REbal6oul+Azpr7S02Je+8Ee2QIDAQAB"
}
```

### DNS Propagation Checker

- **Tool:** [whatsmydns.net](https://www.whatsmydns.net/#A/lumina.qd.je)
- **Usage:** Verify DNS records have propagated globally before clicking "Verify" in Zoho

---

## Troubleshooting & Fixes

### Issue 1: Wrong FQDN for DNS Records

**Problem:** Used `name: "lumina"` which created records at `lumina.lumina.qd.je` instead of `lumina.qd.je`.

**Fix:** Use `name: "@"` for zone root records (MX, SPF at root).

---

### Issue 2: Zone Read-Only (hosted_dns_zone_read_only)

**Problem:** DigitalPlat API returned zone read-only error when trying to add records.

**Fix:** Zone was in `failed` status. Called `POST /dns/enable` to reactivate:
```
POST /domains/lumina.qd.je/dns/enable
```

---

### Issue 3: MX Records with Wrong Hostnames

**Problem:** MX values showed `mx.zoho.com.lumina.qd.je.` instead of `mx.zoho.com.` because the API treated hostnames as relative names and appended the zone origin.

**Fix:** All 3 MX records were PATCHed with trailing dots in the values:
- `"10 mx.zoho.com."` (not `"10 mx.zoho.com"`)
- `"20 mx2.zoho.com."`
- `"50 mx3.zoho.com."`

> **Key insight:** In the DigitalPlat API values array for MX records, the format is `"priority hostname"` with a trailing dot to make it an FQDN.

---

### Issue 4: Zone Convergence Delay

**Problem:** Serial mismatch between primary and secondary DNS after adding records.

**Resolution:** After multiple enable cycles, zone eventually converged:
- Serial: `2026080247` (primary = secondary ✅)
- Generation: `34/34` (applied = generation ✅)
- Status: `active` ✅

---

### Issue 5: DKIM Verification Failure in Zoho

**Problem:** Zoho reports "Unable to verify the DKIM record" immediately after adding the record.

**Cause:** DNS propagation takes time (typically 30-40 minutes for TXT records).

**Fix:** Wait for propagation, then retry verification. Use [whatsmydns.net](https://www.whatsmydns.net) to check propagation status.

---

### Issue 6: PowerShell JSON Escaping

**Problem:** Long JSON strings with special characters (semicolons, equals signs) caused PowerShell parsing errors.

**Fix:** Write JSON to a file first, then read it back:
```powershell
# Write to file
'{ "type": "TXT", ... }' | Out-File "body.json" -Encoding UTF8

# Read and send
$body = [System.IO.File]::ReadAllText("body.json")
Invoke-WebRequest -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) ...
```

---

## Current Status

| Component | Status | Notes |
|---|---|---|
| **Zoho Organization** | ✅ Active | `lumina.qd.je` domain verified |
| **Admin Account** | ✅ Active | `maskedes@lumina.qd.je` |
| **Department Accounts** | ✅ Created | 4 accounts (support, billing, creators, safety) |
| **MX Records** | ✅ Propagated | 3 records (10, 20, 50) |
| **SPF Record** | ✅ Verified | Confirmed by Zoho |
| **DKIM Record** | ⏳ Propagating | Added, awaiting DNS propagation |
| **DMARC Record** | ✅ Added | Quarantine policy active |
| **Email Sending** | ⏳ Pending | Test after DKIM verification |
| **Email Receiving** | ⏳ Pending | Test after MX verification in Zoho |

---

## Next Steps

1. **Wait 30-40 minutes** for DKIM DNS propagation
2. **Verify DKIM** in Zoho Admin Console → Email Configuration → DKIM → Verify
3. **Verify MX** in Zoho Admin Console → Email Configuration → MX → Verify
4. **Test sending** — Send an email from `support@lumina.qd.je` to an external address (e.g., Gmail)
5. **Test receiving** — Send an email to `support@lumina.qd.je` from an external address
6. **Check authentication headers** — Verify SPF ✅ / DKIM ✅ / DMARC ✅ pass in received emails
7. **Change default passwords** — Update all department account passwords after first login
8. **Enable 2FA** — Enable two-factor authentication on the admin account
9. **Configure email forwarding** — Set up forwarding rules if needed
10. **Set up email signatures** — Add professional signatures for each department

---

## Quick Reference Card

```
Domain:           lumina.qd.je
DNS Provider:     DigitalPlat
API Endpoint:     https://domain-api.digitalplat.org/api/v1
Zoho Admin:       https://mailadmin.zoho.com

Email Addresses:
  maskedes@lumina.qd.je    (Admin)
  support@lumina.qd.je     (Support)
  billing@lumina.qd.je     (Billing)
  creators@lumina.qd.je    (Creators)
  safety@lumina.qd.je      (Safety)

MX Servers:
  10 mx.zoho.com
  20 mx2.zoho.com
  50 mx3.zoho.com

DNS Records: 8 total (2 NS + 3 MX + SPF + DKIM + DMARC)
```

---

*Document generated on August 2, 2026*
*Project: BillPay (lumina.qd.je)*
