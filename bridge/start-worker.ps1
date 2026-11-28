# Starts the Cera forex worker on this PC: hands Exness demos to new forex challenges and syncs every
# active account's balance, equity and trades to the live database every 60 seconds.
# Needs start-bridge.ps1 running too. Keep this window open.
$root = Split-Path $PSScriptRoot -Parent
$env:FOREX_WORKER = 'true'
$env:PORT = '8085'   # local only; the public site stays on Render
Write-Host 'Cera forex worker starting (keep this window open)' -ForegroundColor Green
Set-Location (Join-Path $root 'server')
node src/index.js
