$ErrorActionPreference = 'Continue'
$acc = 'f1c75122556ddf9354a6c53ffccb16bf'
$app = '84853ff932283adc0d35a9898b2d07b7'
$appTok = '7ab63627221f6668ee4eaf7b9f7ebd5b8f032adfb10dcd10080d451c911ef868'
$acctTok = 'cfut_rwkjcpJNBtMo1nTBSeU25aUZLFLD8slZMTowdTlMfb762970'

function Call($label, $method, $url, $bearer) {
    Write-Output "=== $label ==="
    try {
        $r = Invoke-RestMethod -Uri $url -Headers @{ Authorization = "Bearer $bearer" } -Method $method -ContentType 'application/json'
        $r | ConvertTo-Json -Depth 6
    } catch {
        Write-Output "FAIL: $($_.Exception.Message)"
        if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
    }
    Write-Output ""
}

$v4 = "https://api.cloudflare.com/client/v4/accounts/$acc/realtime/kit/$app"
Call 'V4 meetings with APP token' 'Get' "$v4/meetings" $appTok
Call 'V4 meetings with ACCT token' 'Get' "$v4/meetings" $acctTok
Call 'V2 presets with ACCT token' 'Get' 'https://api.realtime.cloudflare.com/v2/presets' $acctTok
