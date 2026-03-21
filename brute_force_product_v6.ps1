$apiKey = "8FMqTSLCNIk6IwCe.sgl5_HRz3lzngAhzk5_f9HQ3HJsnaYreKWbKf2H7uq07_LQD"
$url = "https://test.dodopayments.com/products"

$body = @{
    name = "Donation v6"
    tax_category = "digital_products"
    price = @{
        type = "one_time_price"
        price = 5000
        currency = "UGX"
        discount = 0
        purchasing_power_parity = $false
        pay_what_you_want = $true
        minimum_price = 1000
    }
} | ConvertTo-Json -Depth 5

$headers = @{
    Authorization = "Bearer $apiKey"
    "Content-Type" = "application/json"
}

try {
    $response = Invoke-RestMethod -Uri $url -Method Post -Headers $headers -Body $body
    Write-Host "SUCCESS!"
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Host "FAILED:"
    Write-Host $_.Exception.Message
    if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}
