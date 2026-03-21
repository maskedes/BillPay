$apiKey = "MPfUaK4IHFe_DSIg.YZglhjXR1Bc0v7W3d3k1XnzcF6EPW98OF--2thC_ES5W_Itr"
$productId = "pdt_0NaucjaWppma8NTXw1hvi"
$url = "https://live.dodopayments.com/checkout-sessions"

$body = @{
    product_cart = @(
        @{
            product_id = $productId
            quantity = 1
            amount = 5000
        }
    )
    customer = @{
        email = "test@example.com"
        name = "Tester"
    }
    return_url = "https://example.com"
} | ConvertTo-Json -Depth 5

$headers = @{
    Authorization = "Bearer $apiKey"
    "Content-Type" = "application/json"
}

try {
    $response = Invoke-RestMethod -Uri $url -Method Post -Headers $headers -Body $body
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Error $_
}
