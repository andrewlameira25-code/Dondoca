@echo off
chcp 65001 >nul
title Dondocca - Inicializador WhatsApp + Tunnel
color 0A

set "ROOT_DIR=%~dp0"
set "WORKER_DIR=%ROOT_DIR%whatsapp-worker"

echo ============================================================
echo   DONDOCCA - INICIANDO WHATSAPP WORKER + CLOUDFLARE TUNNEL
echo ============================================================
echo.

if not exist "%WORKER_DIR%\package.json" (
    echo [ERRO] Pasta whatsapp-worker nao encontrada em: %WORKER_DIR%
    pause
    exit /b 1
)

if not exist "%WORKER_DIR%\.env" (
    echo [INFO] Criando whatsapp-worker\.env a partir de .env.example...
    copy /Y "%WORKER_DIR%\.env.example" "%WORKER_DIR%\.env" >nul
)

if not exist "%WORKER_DIR%\node_modules" (
    echo [INFO] Instalando dependencias do whatsapp-worker...
    pushd "%WORKER_DIR%"
    call npm install
    popd
)

echo [1/2] Abrindo janela do WhatsApp Worker (porta 8080, com auto-restart)...
start "Dondocca - WhatsApp Worker (8080)" powershell -NoExit -Command "Set-Location '%WORKER_DIR%'; while ($true) { Write-Host '[INFO] Subindo Dondocca WhatsApp Worker...' -ForegroundColor Green; npm start; Write-Host '[AVISO] Worker parou. Reiniciando em 5 segundos...' -ForegroundColor Yellow; Start-Sleep -Seconds 5 }"

echo [INFO] Aguardando 3 segundos para o Worker iniciar...
timeout /t 3 /nobreak >nul

echo [2/2] Abrindo janela do Cloudflare Tunnel (HTTPS para o Render)...
set "CLOUDFLARED_CMD=cloudflared"
where cloudflared >nul 2>nul
if errorlevel 1 (
    if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
        set "CLOUDFLARED_CMD=C:\Program Files (x86)\cloudflared\cloudflared.exe"
    ) else if exist "C:\Program Files\cloudflared\cloudflared.exe" (
        set "CLOUDFLARED_CMD=C:\Program Files\cloudflared\cloudflared.exe"
    )
)

start "Dondocca - Cloudflare Tunnel (Render)" cmd /k "chcp 65001 >nul && echo ============================================================ && echo   COPIE A URL https://....trycloudflare.com ABAIXO && echo   E COLE EM EVOLUTION_API_URL NO RENDER && echo ============================================================ && echo. && "%CLOUDFLARED_CMD%" tunnel --protocol http2 --url http://localhost:8080"

echo.
echo [OK] As duas janelas foram abertas!
echo      - Nao feche as janelas enquanto o WhatsApp estiver em uso.
echo      - Copie a URL https://....trycloudflare.com da janela do Tunnel
echo        e atualize EVOLUTION_API_URL no Render (se tiver mudado).
echo.
timeout /t 6 >nul
exit /b 0
