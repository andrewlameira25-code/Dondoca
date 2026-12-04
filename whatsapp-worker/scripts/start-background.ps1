$ErrorActionPreference = 'SilentlyContinue'
$WorkerDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $WorkerDir 'logs'
$PidsFile = Join-Path $LogDir 'pids.json'
$EnvFile = Join-Path $WorkerDir '.env'
$EnvExample = Join-Path $WorkerDir '.env.example'

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

if (-not (Test-Path $EnvFile) -and (Test-Path $EnvExample)) {
    Copy-Item -Path $EnvExample -Destination $EnvFile -Force
}

# Ler NGROK_DOMAIN do .env
$NgrokDomain = ''
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match '^\s*NGROK_DOMAIN\s*=\s*(.+?)\s*$') {
            $NgrokDomain = $Matches[1].Trim().Trim('"').Trim("'")
        }
    }
}

$pids = @{
    workerLoopPid = $null
    tunnelPid = $null
    tunnelType = $null
    ngrokDomain = $NgrokDomain
    startedAt = (Get-Date -Format 'o')
}

# 1. Subir WhatsApp Worker (somente se porta 8080 nao estiver em uso)
$portListening = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
if (-not $portListening) {
    $loopScript = Join-Path $PSScriptRoot 'worker-loop.ps1'
    $workerProc = Start-Process -FilePath 'powershell.exe' `
        -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $loopScript) `
        -WorkingDirectory $WorkerDir `
        -WindowStyle Hidden `
        -PassThru
    $pids.workerLoopPid = $workerProc.Id
    Start-Sleep -Seconds 3
}

# 2. Subir Tunnel (Ngrok fixo ou fallback Cloudflare) em segundo plano
if (-not [string]::IsNullOrWhiteSpace($NgrokDomain)) {
    $existingNgrok = Get-Process -Name 'ngrok' -ErrorAction SilentlyContinue
    if (-not $existingNgrok) {
        $ngrokCmd = (Get-Command 'ngrok' -ErrorAction SilentlyContinue).Source
        if (-not $ngrokCmd) {
            $wingetNgrok = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\ngrok.exe'
            if (Test-Path $wingetNgrok) { $ngrokCmd = $wingetNgrok }
        }
        if ($ngrokCmd) {
            $ngrokOut = Join-Path $LogDir 'ngrok.log'
            $ngrokErr = Join-Path $LogDir 'ngrok-err.log'
            $tunnelProc = Start-Process -FilePath $ngrokCmd `
                -ArgumentList @('http', "--domain=$NgrokDomain", '8080', '--log=stdout') `
                -WorkingDirectory $WorkerDir `
                -RedirectStandardOutput $ngrokOut `
                -RedirectStandardError $ngrokErr `
                -WindowStyle Hidden `
                -PassThru
            $pids.tunnelPid = $tunnelProc.Id
            $pids.tunnelType = 'ngrok'
        }
    } else {
        $pids.tunnelPid = $existingNgrok[0].Id
        $pids.tunnelType = 'ngrok'
    }
} else {
    $existingCf = Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue
    if (-not $existingCf) {
        $cfCmd = (Get-Command 'cloudflared' -ErrorAction SilentlyContinue).Source
        if (-not $cfCmd -and (Test-Path 'C:\Program Files (x86)\cloudflared\cloudflared.exe')) {
            $cfCmd = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
        } elseif (-not $cfCmd -and (Test-Path 'C:\Program Files\cloudflared\cloudflared.exe')) {
            $cfCmd = 'C:\Program Files\cloudflared\cloudflared.exe'
        }
        if ($cfCmd) {
            $cfOut = Join-Path $LogDir 'cloudflared.log'
            $cfErr = Join-Path $LogDir 'cloudflared-err.log'
            $tunnelProc = Start-Process -FilePath $cfCmd `
                -ArgumentList @('tunnel', '--protocol', 'http2', '--url', 'http://localhost:8080') `
                -WorkingDirectory $WorkerDir `
                -RedirectStandardOutput $cfOut `
                -RedirectStandardError $cfErr `
                -WindowStyle Hidden `
                -PassThru
            $pids.tunnelPid = $tunnelProc.Id
            $pids.tunnelType = 'cloudflared'
        }
    }
}

$pids | ConvertTo-Json | Set-Content -Path $PidsFile -Encoding UTF8
