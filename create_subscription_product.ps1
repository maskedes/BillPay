$apiKey = "8FMqTSLCNIk6IwCe.sgl5_HRz3lzngAhzk5_f9HQ3HJsnaYreKWbKf2H7uq07_LQD"
$url = "https://test.dodopayments.com/products"

$body = @{
    name = "Premium Subscription"
    description = "Access to exclusive premium videos"
    tax_category = "digital_products"
    price = @{
        type = "recurring_price"
        price = 500
        currency = "USD"
        discount = 0
        purchasing_power_parity = $false
        interval = "month"
        interval_count = 1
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
