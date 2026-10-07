$ErrorActionPreference = 'Continue'
$app = '2854ad35-b2c7-48ac-915d-9aabf2058531'
$acc = 'f1c75122556ddf9354a6c53ffccb16bf'
$tok = 'cfut_rwkjcpJNBtMo1nTBSeU25aUZLFLD8slZMTowdTlMfb762970'
$base = "https://api.cloudflare.com/client/v4/accounts/$acc/realtime/kit/$app"
$h = @{ Authorization = "Bearer $tok" }

function Call($label, $method, $url) {
    Write-Output "=== $label ==="
    try {
        $params = @{ Uri = $url; Headers = $h; Method = $method }
        $r = Invoke-RestMethod @params
        $r | ConvertTo-Json -Depth 8
    } catch {
        Write-Output "FAIL: $($_.Exception.Message)"
        if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
    }
    Write-Output ""
}

Call 'GET presets' 'Get' "$base/presets"
Call 'GET meetings' 'Get' "$base/meetings"
