# RealtimeKit API validation script (uses account-level CF API token)
$ErrorActionPreference = 'Stop'
$acc = 'f1c75122556ddf9354a6c53ffccb16bf'
$app = '84853ff932283adc0d35a9898b2d07b7'
$tok = 'cfut_rwkjcpJNBtMo1nTBSeU25aUZLFLD8slZMTowdTlMfb762970'
$base = "https://api.cloudflare.com/client/v4/accounts/$acc/realtime/kit/$app"
$h = @{ Authorization = "Bearer $tok" }

function Call($label, $method, $url, $body) {
    Write-Output "=== $label ==="
    try {
        $params = @{ Uri = $url; Headers = $h; Method = $method }
        if ($body) { $params.Body = $body; $params.ContentType = 'application/json' }
        $r = Invoke-RestMethod @params
        $r | ConvertTo-Json -Depth 8
    } catch {
        Write-Output "FAIL: $($_.Exception.Message)"
        if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
    }
    Write-Output ""
}

Call 'GET meetings' 'Get' "$base/meetings" $null
Call 'GET presets' 'Get' "$base/presets" $null
Call 'POST create meeting' 'Post' "$base/meetings" '{"title":"lumina-rtk-validate"}'
