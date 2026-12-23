$ErrorActionPreference = 'Stop'
Write-Host 'Z Filter quality system setup' -ForegroundColor Cyan
Write-Host 'This creates the free D1 database, applies its schema, sets a separate runner key, then deploys.'
Write-Host 'Use a token with Account: D1 Edit + Workers Scripts Edit, OR press Enter and authenticate with Wrangler in your browser.' -ForegroundColor Yellow

$secure = Read-Host 'Cloudflare API token (hidden; press Enter to use browser login)' -AsSecureString
if ($secure.Length -gt 0) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $env:CLOUDFLARE_API_TOKEN = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
} else {
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  Write-Host 'Opening Cloudflare browser login. Sign in to the account shown in the output.' -ForegroundColor Cyan
  & npx wrangler login
  if ($LASTEXITCODE -ne 0) { throw 'Wrangler browser login failed.' }
}
$accountId = (Read-Host 'Cloudflare Account ID').Trim()
if ($accountId -notmatch '^[a-fA-F0-9]{32}$') {
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  throw 'Account ID format is invalid. Copy the 32-character Cloudflare Account ID again.'
}
$env:CLOUDFLARE_ACCOUNT_ID = $accountId

try {
  Write-Host 'Creating/attaching D1 database in Western Europe...'
  & npx wrangler d1 create zfilter-quality --binding QUALITY_DB --update-config --location weur
  if ($LASTEXITCODE -ne 0) { throw 'D1 creation failed. For API-token mode, verify Account: D1 Edit and account scope. For browser-login mode, verify the selected account has D1 access. Do not share credentials.' }

  Write-Host 'Applying database schema...'
  & npx wrangler d1 migrations apply zfilter-quality --remote
  if ($LASTEXITCODE -ne 0) { throw 'D1 migration failed. Send the red error text; do not delete the database.' }

  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $runnerKey = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
  $rng.Dispose()

  Write-Host ''
  Write-Host 'Copy this one-time runner key locally. Do not post it in chat:' -ForegroundColor Yellow
  Write-Host $runnerKey -ForegroundColor Yellow
  Write-Host 'Wrangler will now ask for the same key. Paste it into its prompt.'
  & npx wrangler secret put QUALITY_RUNNER_KEY
  if ($LASTEXITCODE -ne 0) { throw 'Setting QUALITY_RUNNER_KEY failed.' }

  Write-Host 'Deploying the updated Worker...'
  & npx wrangler deploy
  if ($LASTEXITCODE -ne 0) { throw 'Deploy failed. D1 and migration remain; send the red error text without any secret.' }

  Write-Host ''
  Write-Host 'Done. In GitHub repository Settings > Secrets and variables > Actions, add:' -ForegroundColor Green
  Write-Host '  WORKER_URL = https://zfilter-bot.omidabaspor182.workers.dev'
  Write-Host '  WORKER_TEST_KEY = the one-time runner key printed above'
} finally {
  Remove-Item Env:\CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:\CLOUDFLARE_ACCOUNT_ID -ErrorAction SilentlyContinue
}
