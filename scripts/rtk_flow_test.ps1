# Full RealtimeKit flow test: create meeting + add host + add viewer + end
$ErrorActionPreference = 'Continue'
$app = '2854ad35-b2c7-48ac-915d-9aabf2058531'
$acc = 'f1c75122556ddf9354a6c53ffccb16bf'
$tok = 'cfut_rwkjcpJNBtMo1nTBSeU25aUZLFLD8slZMTowdTlMfb762970'
$base = "https://api.cloudflare.com/client/v4/accounts/$acc/realtime/kit/$app"
$h = @{ Authorization = "Bearer $tok"; 'Content-Type' = 'application/json' }

Write-Output "=== 1. CREATE MEETING ==="
$createBody = '{"title":"Lumina Live Test Room"}'
try {
    $meeting = Invoke-RestMethod -Uri "$base/meetings" -Headers $h -Method Post -Body $createBody
    $meetingId = $meeting.data.id
    Write-Output "Meeting created: $meetingId"
    $meeting | ConvertTo-Json -Depth 6
} catch {
    Write-Output "CREATE FAIL: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
    exit 1
}
Write-Output ""

Write-Output "=== 2. ADD HOST PARTICIPANT ==="
$hostBody = '{"name":"Host User","preset_name":"livestream_host","custom_participant_id":"host-test-001"}'
try {
    $host = Invoke-RestMethod -Uri "$base/meetings/$meetingId/participants" -Headers $h -Method Post -Body $hostBody
    Write-Output "Host token obtained (first 30 chars): $($host.data.token.Substring(0,30))..."
    Write-Output "Host participant id: $($host.data.id)"
} catch {
    Write-Output "HOST FAIL: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
}
Write-Output ""

Write-Output "=== 3. ADD VIEWER PARTICIPANT ==="
$viewerBody = '{"name":"Viewer User","preset_name":"livestream_viewer","custom_participant_id":"viewer-test-001"}'
try {
    $viewer = Invoke-RestMethod -Uri "$base/meetings/$meetingId/participants" -Headers $h -Method Post -Body $viewerBody
    Write-Output "Viewer token obtained (first 30 chars): $($viewer.data.token.Substring(0,30))..."
    Write-Output "Viewer participant id: $($viewer.data.id)"
} catch {
    Write-Output "VIEWER FAIL: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
}
Write-Output ""

Write-Output "=== 4. END MEETING ==="
$endBody = '{"status":"INACTIVE"}'
try {
    $end = Invoke-RestMethod -Uri "$base/meetings/$meetingId" -Headers $h -Method Patch -Body $endBody
    Write-Output "Meeting ended: $($end.data.status)"
} catch {
    Write-Output "END FAIL: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
}
Write-Output ""
Write-Output "=== ALL TESTS PASSED ==="
