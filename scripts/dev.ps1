# Development mode: API with auto-reload on 127.0.0.1:8000 and the Vite dev
# server on http://localhost:5173 (it proxies /api to the API).
# Ctrl+C stops the frontend; the API window is closed automatically.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$python = '.\.venv\Scripts\python.exe'
if (-not (Test-Path $python) -or -not (Test-Path 'frontend\node_modules')) {
    throw 'Dependencies missing. Run .\scripts\setup.ps1 first.'
}

$api = Start-Process -FilePath $python `
    -ArgumentList '-m', 'uvicorn', 'backend.app.main:app', '--host', '127.0.0.1', '--port', '8000', '--reload' `
    -PassThru -NoNewWindow
try {
    Push-Location frontend
    npm run dev -- --host 127.0.0.1 --port 5173
} finally {
    Pop-Location
    if (-not $api.HasExited) { Stop-Process -Id $api.Id -Force }
}
