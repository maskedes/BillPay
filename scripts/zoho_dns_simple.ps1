$token = "RpZmgN4pB3BezuJcBG4n7dmuEAwy"
$headers = @{
    "Authorization" = "Token $token"
    "Content-Type" = "application/json"
}

# MX Records
$mxBody = '{"type":"MX","rrset":"lumina.qd.je","ttl":3600,"records":["10 mx.zoho.com.","20 mx2.zoho.com.","50 mx3.zoho.com."]}'
try {
    $r = Invoke-RestMethod -Uri "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/MX/lumina.qd.je/" -Headers $headers -Method PUT -Body $mxBody
    Write-Output "MX OK: $($r.records -join ', ')"
} catch {
    Write-Output "MX FAIL: $($_.Exception.Message)"
}

# SPF Record
$spfBody = '{"type":"TXT","rrset":"lumina.qd.je","ttl":3600,"records":["\"v=spf1 include:zohomail.com ~all\""]}'
try {
    $r = Invoke-RestMethod -Uri "https://desec.io/api/v1/domains/lumina.qd.je/rrsets/TXT/lumina.qd.je/" -Headers $headers -Method PUT -Body $spfBody
    Write-Output "SPF OK: $($r.records -join ', ')"
} catch {
    Write-Output "SPF FAIL: $($_.Exception.Message)"
}
