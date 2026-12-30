<#
.SYNOPSIS
    Local DevSecOps verification runner for Jana Seva 3.0 / GURU V3.
.DESCRIPTION
    Runs:
      1. OSV dependency vulnerability scan (backend/scan.ps1)
      2. Gitleaks secret scan via Docker (zricethezav/gitleaks) on backend/src
      3. Full Maven build & integration test suite (.\mvnw.cmd -B -ntp clean verify)
      4. Production Docker image build (jana-final:verify)
#>
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
    Write-Host "=== [1/4] OSV Dependency Vulnerability Scan ===" -ForegroundColor Cyan
    powershell -NoProfile -ExecutionPolicy Bypass -File "$repoRoot\backend\scan.ps1"
    if ($LASTEXITCODE -ne 0) { throw "OSV scan failed with exit code $LASTEXITCODE" }

    Write-Host "=== [2/4] Gitleaks Secret Scan (Docker) ===" -ForegroundColor Cyan
    docker run --rm -v "${repoRoot}\backend\src:/src:ro" zricethezav/gitleaks:latest dir /src --no-banner --redact
    if ($LASTEXITCODE -ne 0) { throw "Gitleaks detected potential secrets (exit $LASTEXITCODE)" }

    Write-Host "=== [3/4] Maven Clean Verify ===" -ForegroundColor Cyan
    & "$repoRoot\backend\mvnw.cmd" -f "$repoRoot\backend\pom.xml" -B -ntp clean verify
    if ($LASTEXITCODE -ne 0) { throw "Maven verify failed with exit code $LASTEXITCODE" }

    Write-Host "=== [4/4] Production Docker Build ===" -ForegroundColor Cyan
    docker build -t jana-final:verify "$repoRoot\backend"
    if ($LASTEXITCODE -ne 0) { throw "Docker build failed with exit code $LASTEXITCODE" }

    Write-Host "=== ALL SECURITY VERIFICATION CHECKS PASSED ===" -ForegroundColor Green
} finally {
    Pop-Location
}
