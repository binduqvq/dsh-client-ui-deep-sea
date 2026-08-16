# stop-screenshot-server.ps1 - stop the disposable harness web instance that
# start-screenshot-server.ps1 started. Kills the recorded process tree only;
# the running desktop harness is never touched.
$ErrorActionPreference = 'SilentlyContinue'

$packageRoot = Split-Path $PSScriptRoot -Parent
$shotsDir = Join-Path $packageRoot '.shots'
$pidFile = Join-Path $shotsDir 'backend.pid'

if (-not (Test-Path $pidFile)) {
  Write-Host 'no screenshot server pid file; nothing to stop.'
  exit 0
}

$backendPid = [int](Get-Content $pidFile -Raw)
if ($backendPid -gt 0) {
  taskkill /PID $backendPid /T /F 2>$null | Out-Null
  Write-Host "stopped screenshot server pid $backendPid"
}
Remove-Item $pidFile -Force
