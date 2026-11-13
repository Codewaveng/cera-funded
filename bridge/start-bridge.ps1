# Starts the MT5 bridge with the key from server/.env (MT5_BRIDGE_KEY), so both sides always match.
# Usage (PowerShell, on the machine running MT5):  .\bridge\start-bridge.ps1
$envFile = Join-Path $PSScriptRoot '..\server\.env'
if (-not $env:BRIDGE_KEY -and (Test-Path $envFile)) {
  $line = Get-Content $envFile | Where-Object { $_ -match '^\s*MT5_BRIDGE_KEY\s*=' } | Select-Object -First 1
  if ($line) { $env:BRIDGE_KEY = ($line -split '=', 2)[1].Trim() }
}
if (-not $env:BRIDGE_KEY) { Write-Error 'Set MT5_BRIDGE_KEY in server/.env (or BRIDGE_KEY in this shell) first.'; exit 1 }
python (Join-Path $PSScriptRoot 'mt5_bridge.py')
