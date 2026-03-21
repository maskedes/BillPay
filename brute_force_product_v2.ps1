$apiKey = "8FMqTSLCNIk6IwCe.sgl5_HRz3lzngAhzk5_f9HQ3HJsnaYreKWbKf2H7uq07_LQD"
$url = "https://test.dodopayments.com/products"

$structures = @(
    # Variant A: type inside price
    @{
        name = "Price Obj with Type"
        description = "Support the creator"
        tax_category = "digital_products"
        price = @{
            type = "one_time"
            amount = 5000
            currency = "UGX"
            pay_what_you_want = $true
            minimum_price = 1000
        }
    },
    # Variant B: type outside, amount/currency inside
    @{
        name = "Price Obj without Type"
        description = "Support the creator"
        tax_category = "digital_products"
        price_type = "one_time"
        price = @{
            amount = 5000
            currency = "UGX"
            pay_what_you_want = $true
            minimum_price = 1000
        }
    },
    # Variant C: Price Detail (back to this, but maybe with price instead of price_detail?)
    @{
        name = "Price Detail Flat"
        description = "Support the creator"
        tax_category = "digital_products"
        price = @{
            type = "one_time_price"
            price = 5000
            currency = "UGX"
            pay_what_you_want = $true
            minimum_price = 1000
        }
    }
)

foreach ($s in $structures) {
    $body = $s | ConvertTo-Json -Depth 5
    Write-Host "Trying $($s.name)..."
    try {
        $response = Invoke-RestMethod -Uri $url -Method Post -Headers @{ Authorization = "Bearer $apiKey"; "Content-Type" = "application/json" } -Body $body
        Write-Host "SUCCESS!"
        $response | ConvertTo-Json -Depth 5
        break
    } catch {
        Write-Host "FAILED:"
        Write-Host $_.Exception.Message
        if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
    }
}
