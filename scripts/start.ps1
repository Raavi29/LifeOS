# Everyday mode: build the dashboard once, then serve the dashboard and API
# from a single process at http://127.0.0.1:8000. Local machine only.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$python = '.\.venv\Scripts\python.exe'
if (-not (Test-Path $python) -or -not (Test-Path 'frontend\node_modules')) {
    throw 'Dependencies missing. Run .\scripts\setup.ps1 first.'
}

Push-Location frontend
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
} finally { Pop-Location }

Write-Host 'LIFEOS running at http://127.0.0.1:8000'
& $python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
