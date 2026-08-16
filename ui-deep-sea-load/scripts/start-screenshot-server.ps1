# start-screenshot-server.ps1 - boot a disposable harness web instance for
# scripts/capture-screenshots.mjs.
#
# The instance uses a fresh DSH_HOME under this package's .shots/ directory,
# so the main interface opens with no conversation history. It never touches
# the running desktop home. Stop it with stop-screenshot-server.ps1.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\start-screenshot-server.ps1 [-Port 53210]
param(
  [int]$Port = 53210
)
$ErrorActionPreference = 'Stop'

$packageRoot = Split-Path $PSScriptRoot -Parent
$shotsDir = Join-Path $packageRoot '.shots'
$homeDir = Join-Path $shotsDir 'home'
$logOut = Join-Path $shotsDir 'server.log'
$logErr = Join-Path $shotsDir 'server.err.log'
$pidFile = Join-Path $shotsDir 'backend.pid'

$localAppData = $env:LOCALAPPDATA
if ([string]::IsNullOrWhiteSpace($localAppData)) {
  $localAppData = Join-Path $env:USERPROFILE 'AppData\Local'
}
$node = Join-Path $localAppData 'harness\node\node.exe'
$bin = Join-Path $localAppData 'harness\app\lib\bin.js'
if (-not (Test-Path $node) -or -not (Test-Path $bin)) {
  Write-Host '[ERROR] installed harness runtime not found under' $localAppData -ForegroundColor Red
  Write-Host 'Expected:' $node -ForegroundColor Red
  exit 1
}

New-Item -ItemType Directory -Force $shotsDir | Out-Null
New-Item -ItemType Directory -Force $homeDir | Out-Null
$patch = Join-Path $homeDir 'cordis.patch.yml'
if (-not (Test-Path $patch)) {
  Set-Content -Path $patch -Value "# disposable screenshot home`n[]`n" -Encoding UTF8
}

# A previous server on this port would make the boot fail; stop it first.
& (Join-Path $PSScriptRoot 'stop-screenshot-server.ps1') | Out-Null

$env:DSH_HOME = $homeDir
Remove-Item $logOut, $logErr -Force -ErrorAction SilentlyContinue
$process = Start-Process -FilePath $node `
  -ArgumentList @($bin, 'web', '--port', "$Port") `
  -WorkingDirectory (Split-Path $node) `
  -WindowStyle Hidden `
  -RedirectStandardOutput $logOut `
  -RedirectStandardError $logErr `
  -PassThru
Set-Content -Path $pidFile -Value $process.Id

$deadline = (Get-Date).AddSeconds(60)
$ready = $false
while ((Get-Date) -lt $deadline) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port" -UseBasicParsing -TimeoutSec 3
    if ($response.StatusCode -eq 200) { $ready = $true; break }
  } catch {
  }
  Start-Sleep -Milliseconds 500
}

if (-not $ready) {
  Write-Host '[ERROR] harness server did not answer on port' $Port -ForegroundColor Red
  if (Test-Path $logErr) { Get-Content $logErr -Tail 15 }
  exit 1
}

Write-Host "harness screenshot server ready: http://127.0.0.1:$Port"
Write-Host "DSH_HOME: $homeDir (no history)"
Write-Host 'Next: node scripts/capture-screenshots.mjs --url' "http://127.0.0.1:$Port"
