# Runs every quality gate from AGENTS.md: backend tests, frontend tests, build and lint,
# and whitespace checks on the working tree.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

& .\.venv\Scripts\python.exe -m pytest backend\tests -q
if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed' }
Push-Location frontend
try {
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Frontend tests failed' }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
    npm run lint
    if ($LASTEXITCODE -ne 0) { throw 'Frontend lint failed' }
} finally { Pop-Location }
git diff --check
if ($LASTEXITCODE -ne 0) { throw 'git diff --check failed' }
Write-Host 'All checks passed.'
