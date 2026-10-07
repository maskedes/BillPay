# Add Zoho Mail DNS records to deSEC
# Run: .\scripts\add_zoho_dns.ps1

$token = "RpZmgN4pB3BezuJcBG4n7dmuEAwy"
$headers = @{
    "Authorization" = "Token $token"
    "Content-Type" = "application/json"
}
$baseUrl = "https://desec.io/api/v1/domains/lumina.qd.je/rrsets"

function Add-DnsRecord {
    param([string]$Type, [string]$Ttl, [string[]]$Records)
    $body = @{
        type = $Type
        rrset = "lumina.qd.je"
        ttl = [int]$Ttl
        records = $Records
    } | ConvertTo-Json -Depth 3
    
    $url = "$baseUrl/$Type/lumina.qd.je/"
    try {
        $result = Invoke-RestMethod -Uri $url -Headers $headers -Method PUT -Body $body
        Write-Host "  ✅ $Type set: $($result.records -join ', ')" -ForegroundColor Green
    } catch {
        Write-Host "  ❌ $Type failed: $($_.Exception.Message)" -ForegroundColor Red
    }
}

Write-Host "`n🔧 Adding Zoho Mail DNS records to lumina.qd.je...`n" -ForegroundColor Cyan

# 1. MX Records (for receiving email)
Write-Host "📨 MX Records:" -ForegroundColor Yellow
Add-DnsRecord -Type "MX" -Ttl "3600" -Records @("10 mx.zoho.com.", "20 mx2.zoho.com.", "50 mx3.zoho.com.")

# 2. SPF Record (for sending email)
Write-Host "`n🔐 SPF Record:" -ForegroundColor Yellow
Add-DnsRecord -Type "TXT" -Ttl "3600" -Records @('"v=spf1 include:zohomail.com ~all"')

# 3. Verify all records
Write-Host "`n📋 Current DNS records:" -ForegroundColor Cyan
$records = Invoke-RestMethod -Uri $baseUrl/ -Headers $headers -Method GET
$records | ForEach-Object {
    Write-Host "  $($_.type) | $($_.name) | $($_.ttl)s | $($_.records -join ', ')"
}

Write-Host "`n✅ Done! DNS records added. Wait 30min-24h for propagation." -ForegroundColor Green
