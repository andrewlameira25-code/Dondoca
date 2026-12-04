$ErrorActionPreference = 'Continue'
$WorkerDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $WorkerDir 'logs'
$LogFile = Join-Path $LogDir 'worker.log'

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

Set-Location $WorkerDir

while ($true) {
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -Path $LogFile -Value "[$ts] [INFO] Iniciando Dondocca WhatsApp Worker em segundo plano..."

    try {
        & node src/index.js *>> $LogFile
    } catch {
        $errTs = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
        Add-Content -Path $LogFile -Value "[$errTs] [ERRO] Excecao no Worker: $($_.Exception.Message)"
    }

    $restartTs = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    Add-Content -Path $LogFile -Value "[$restartTs] [AVISO] Worker parou. Reiniciando em 5 segundos..."
    Start-Sleep -Seconds 5
}
