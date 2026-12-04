$ErrorActionPreference = 'SilentlyContinue'
$WorkerDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $WorkerDir 'logs'
$PidsFile = Join-Path $LogDir 'pids.json'

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  DONDOCCA - ENCERRANDO WHATSAPP WORKER + TUNNEL' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# 1. Encerrar PID do loop salvo
if (Test-Path $PidsFile) {
    try {
        $saved = Get-Content $PidsFile -Raw | ConvertFrom-Json
        if ($saved.workerLoopPid) {
            Stop-Process -Id $saved.workerLoopPid -Force -ErrorAction SilentlyContinue
            Write-Host "[OK] Loop do Worker encerrado (PID $($saved.workerLoopPid))." -ForegroundColor Green
        }
        if ($saved.tunnelPid) {
            Stop-Process -Id $saved.tunnelPid -Force -ErrorAction SilentlyContinue
            Write-Host "[OK] Tunnel encerrado (PID $($saved.tunnelPid))." -ForegroundColor Green
        }
    } catch {}
    Remove-Item $PidsFile -Force -ErrorAction SilentlyContinue
}

# 2. Garantir que qualquer processo worker-loop.ps1 seja encerrado
Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object {
    $_.CommandLine -like '*worker-loop.ps1*'
} | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Processo worker-loop encerrado (PID $($_.ProcessId))." -ForegroundColor Green
}

# 3. Encerrar node que estiver segurando a porta 8080
$listeners = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
foreach ($l in $listeners) {
    Stop-Process -Id $l.OwningProcess -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Processo na porta 8080 encerrado (PID $($l.OwningProcess))." -ForegroundColor Green
}

# 4. Encerrar ngrok e cloudflared
Get-Process -Name 'ngrok' -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Ngrok encerrado (PID $($_.Id))." -ForegroundColor Green
}
Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Cloudflared encerrado (PID $($_.Id))." -ForegroundColor Green
}

Write-Host ''
Write-Host 'Tudo encerrado com seguranca.' -ForegroundColor Green
