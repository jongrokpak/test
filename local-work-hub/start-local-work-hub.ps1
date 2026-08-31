$ErrorActionPreference = "Stop"

$port = 8787
$url = "http://127.0.0.1:$port"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-LocalHub {
    try {
        Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 2 | Out-Null
        return $true
    } catch {
        return $false
    }
}

if (-not (Test-LocalHub)) {
    Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory $root -WindowStyle Hidden
    Start-Sleep -Seconds 2
}

Start-Process $url
