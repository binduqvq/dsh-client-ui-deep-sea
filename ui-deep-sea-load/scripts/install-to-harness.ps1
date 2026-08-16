# install-to-harness.ps1 - install this package's built lib/ into the running
# harness installation, with timestamped backups.
#
# The desktop harness resolves the plugin through two paths:
#   1. <HarnessHome>\profiles\node_modules\@deepseek-ai\dsh-client-ui-deep-sea
#      (a junction into the app package on the default install; sync follows it)
#   2. <HarnessRoot>\app\node_modules\@deepseek-ai\dsh-client-ui-deep-sea
#
# Both receive the same bytes and each existing lib/ gets a lib.bak-<timestamp>
# backup before overwrite. After the script finishes, fully quit the harness
# from the tray and start it again; Ctrl+Shift+R clears the cached bundle.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\install-to-harness.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\install-to-harness.ps1 `
#     -WebHarnessNodeModules D:\Code\DeepSeekHarnessWeb\package\app\node_modules
param(
  [string]$HarnessRoot = "$env:LOCALAPPDATA\harness",
  [string]$HarnessHome = "$env:DSH_HOME",
  [string]$WebHarnessNodeModules = ''
)
$ErrorActionPreference = 'Stop'

$packageRoot = Split-Path $PSScriptRoot -Parent
$sourceLib = Join-Path $packageRoot 'lib'
$clientJs = Join-Path $sourceLib 'client.js'
if (-not (Test-Path $clientJs)) {
  Write-Host '[ERROR] built bundle not found:' $clientJs -ForegroundColor Red
  Write-Host 'Build it first with: pnpm --filter @deepseek-ai/dsh-client-ui-deep-sea bundle' -ForegroundColor Red
  exit 1
}
$sourceHash = (Get-FileHash $clientJs -Algorithm SHA256).Hash

if ([string]::IsNullOrWhiteSpace($HarnessHome)) {
  $HarnessHome = Join-Path $HarnessRoot 'home'
}

$packageRel = 'node_modules\@deepseek-ai\dsh-client-ui-deep-sea'
$targets = @(
  (Join-Path $HarnessHome "profiles\$packageRel"),
  (Join-Path $HarnessRoot "app\$packageRel")
)
if (-not [string]::IsNullOrWhiteSpace($WebHarnessNodeModules)) {
  $targets += (Join-Path $WebHarnessNodeModules '@deepseek-ai\dsh-client-ui-deep-sea')
}

function Sync-OneTarget([string]$target) {
  if (-not (Test-Path $target)) {
    New-Item -ItemType Directory -Force $target | Out-Null
  }
  $targetLib = Join-Path $target 'lib'
  if (Test-Path $targetLib) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backup = Join-Path $target "lib.bak-$stamp"
    Copy-Item $targetLib $backup -Recurse -Force
    Write-Host "backed up: $targetLib -> $backup"
  }
  Copy-Item "$sourceLib\*" $targetLib -Recurse -Force
  $installedHash = (Get-FileHash (Join-Path $targetLib 'client.js') -Algorithm SHA256).Hash
  if ($installedHash -ne $sourceHash) {
    throw "SHA256 mismatch after sync for $target"
  }
  Write-Host "synced: $targetLib (SHA256 $installedHash.Substring(0,12))"
}

foreach ($target in $targets) {
  if (Test-Path (Split-Path $target -Parent)) {
    Sync-OneTarget $target
  } else {
    Write-Host "skipped (parent missing): $target"
  }
}

Write-Host ''
Write-Host 'Done. Fully quit the harness from the tray, start it again, then Ctrl+Shift+R if the old bundle is cached.'
