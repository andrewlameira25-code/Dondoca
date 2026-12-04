$ErrorActionPreference = 'SilentlyContinue'
$WorkerDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $WorkerDir 'logs'
$LogFile = Join-Path $LogDir 'worker.log'
$EnvFile = Join-Path $WorkerDir '.env'

$NgrokDomain = ''
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match '^\s*NGROK_DOMAIN\s*=\s*(.+?)\s*$') {
            $NgrokDomain = $Matches[1].Trim().Trim('"').Trim("'")
        }
    }
}

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  DONDOCCA - STATUS DO WHATSAPP EM SEGUNDO PLANO' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host ''

$portListening = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
if ($portListening) {
    Write-Host "  WhatsApp Worker (porta 8080): ONLINE (PID $($portListening[0].OwningProcess))" -ForegroundColor Green
} else {
    Write-Host '  WhatsApp Worker (porta 8080): OFFLINE' -ForegroundColor Red
}

$ngrokProc = Get-Process -Name 'ngrok' -ErrorAction SilentlyContinue
$cfProc = Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue
if ($ngrokProc) {
    $urlText = if ($NgrokDomain) { "https://$NgrokDomain" } else { 'ativo' }
    Write-Host "  Tunnel Ngrok                : ONLINE ($urlText | PID $($ngrokProc[0].Id))" -ForegroundColor Green
} elseif ($cfProc) {
    Write-Host "  Tunnel Cloudflare           : ONLINE (PID $($cfProc[0].Id))" -ForegroundColor Green
} else {
    Write-Host '  Tunnel HTTPS                : OFFLINE' -ForegroundColor Red
}

Write-Host ''
Write-Host '--- Ultimas 15 linhas do log do Worker ---' -ForegroundColor Yellow
if (Test-Path $LogFile) {
    Get-Content -Path $LogFile -Tail 15
} else {
    Write-Host '(Nenhum log gravado ainda. Execute iniciar-whatsapp-segundo-plano.vbs)' -ForegroundColor DarkGray
}
Write-Host ''
