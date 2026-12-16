# One-time (and repeatable) setup for Windows PowerShell.
# Creates .venv, installs backend requirements, and installs frontend packages
# from the lockfile. Does not touch data\ or any existing database.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$python = '.\.venv\Scripts\python.exe'
if (-not (Test-Path $python)) {
    Write-Host 'Creating virtual environment in .venv'
    py -3 -m venv .venv
    if ($LASTEXITCODE -ne 0) { python -m venv .venv }
    if ($LASTEXITCODE -ne 0) { throw 'Could not create .venv; install Python 3.11+ first.' }
}
Write-Host 'Installing backend requirements'
& $python -m pip install --upgrade pip | Out-Null
& $python -m pip install -r backend\requirements.txt
if ($LASTEXITCODE -ne 0) { throw 'pip install failed' }

Write-Host 'Installing frontend packages'
Push-Location frontend
try {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
} finally { Pop-Location }

Write-Host 'Setup complete. Start the app with: .\scripts\dev.ps1'
