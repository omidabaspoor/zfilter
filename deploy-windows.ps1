$ErrorActionPreference = 'Stop'
Write-Host "Cloudflare Worker deploy - Z Filter" -ForegroundColor Cyan
$tokenSecure = Read-Host "Paste NEW Cloudflare API token (input hidden)" -AsSecureString
$tokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($tokenSecure)
try { $env:CLOUDFLARE_API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPtr) }
$env:CLOUDFLARE_ACCOUNT_ID = Read-Host "Paste Cloudflare Account ID"
try {
  npx wrangler deploy
  if ($LASTEXITCODE -ne 0) { throw "Wrangler deploy failed (exit $LASTEXITCODE)" }
} finally {
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:\CLOUDFLARE_ACCOUNT_ID -ErrorAction SilentlyContinue
}
Write-Host "Deploy finished. Check the URL printed above." -ForegroundColor Green
