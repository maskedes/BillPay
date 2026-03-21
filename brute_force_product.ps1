$apiKey = "8FMqTSLCNIk6IwCe.sgl5_HRz3lzngAhzk5_f9HQ3HJsnaYreKWbKf2H7uq07_LQD"
$url = "https://test.dodopayments.com/products"

$structures = @(
    # Structure 1: Flat
    @{
        name = "Donation Flat"
        description = "Support the creator"
        tax_category = "digital_products"
        price = 5000
        currency = "UGX"
        pay_what_you_want = $true
        minimum_price = 1000
    },
    # Structure 2: price_detail with type: one_time_price
    @{
        name = "Donation Detail"
        description = "Support the creator"
        tax_category = "digital_products"
        price_detail = @{
            type = "one_time_price"
            amount = 5000
            currency = "UGX"
            pay_what_you_want = $true
            minimum_price = 1000
        }
    },
    # Structure 3: price_detail with type: one_time
    @{
        name = "Donation Detail 2"
        description = "Support the creator"
        tax_category = "digital_products"
        price_detail = @{
            type = "one_time"
            price = 5000
            currency = "UGX"
            pay_what_you_want = $true
            minimum_price = 1000
        }
    }
)

foreach ($s in $structures) {
    $body = $s | ConvertTo-Json -Depth 5
    Write-Host "Trying structure: $($s.name)..."
    try {
        $response = Invoke-RestMethod -Uri $url -Method Post -Headers @{ Authorization = "Bearer $apiKey"; "Content-Type" = "application/json" } -Body $body
        Write-Host "SUCCESS for $($s.name)!"
        $response | ConvertTo-Json -Depth 5
        break
    } catch {
        Write-Host "FAILED for $($s.name):"
        Write-Host $_.Exception.Message
        if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
    }
    Write-Host "-------------------"
}
