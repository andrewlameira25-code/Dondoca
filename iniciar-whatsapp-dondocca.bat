@echo off
chcp 65001 >nul
title Dondocca - Inicializador WhatsApp + Tunnel
color 0A

set "ROOT_DIR=%~dp0"
set "WORKER_DIR=%ROOT_DIR%whatsapp-worker"

echo ============================================================
echo   DONDOCCA - INICIANDO WHATSAPP WORKER + TUNNEL HTTPS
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

rem Le NGROK_DOMAIN do whatsapp-worker\.env (se configurado, usa URL fixa vitalicia do Ngrok)
set "NGROK_DOMAIN="
for /f "usebackq tokens=1,* delims==" %%A in ("%WORKER_DIR%\.env") do (
    if /i "%%A"=="NGROK_DOMAIN" set "NGROK_DOMAIN=%%B"
)

echo [1/2] Abrindo janela do WhatsApp Worker (porta 8080, com auto-restart)...
start "Dondocca - WhatsApp Worker (8080)" powershell -NoExit -Command "Set-Location '%WORKER_DIR%'; while ($true) { Write-Host '[INFO] Subindo Dondocca WhatsApp Worker...' -ForegroundColor Green; npm start; Write-Host '[AVISO] Worker parou. Reiniciando em 5 segundos...' -ForegroundColor Yellow; Start-Sleep -Seconds 5 }"

echo [INFO] Aguardando 3 segundos para o Worker iniciar...
timeout /t 3 /nobreak >nul

if not "%NGROK_DOMAIN%"=="" (
    echo [2/2] Abrindo janela do Ngrok com URL FIXA: https://%NGROK_DOMAIN%
    set "NGROK_CMD=ngrok"
    where ngrok >nul 2>nul
    if errorlevel 1 (
        if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\ngrok.exe" (
            set "NGROK_CMD=%LOCALAPPDATA%\Microsoft\WinGet\Links\ngrok.exe"
        )
    )
    start "Dondocca - Ngrok Fixo (%NGROK_DOMAIN%)" cmd /k "chcp 65001 >nul && echo ============================================================ && echo   URL FIXA VITALICIA ATIVA: https://%NGROK_DOMAIN% && echo   EVOLUTION_API_URL no Render nunca mais precisa mudar! && echo ============================================================ && echo. && "%NGROK_CMD%" http --domain=%NGROK_DOMAIN% 8080"
) else (
    echo [2/2] Abrindo janela do Cloudflare Tunnel (HTTPS temporario)...
    set "CLOUDFLARED_CMD=cloudflared"
    where cloudflared >nul 2>nul
    if errorlevel 1 (
        if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
            set "CLOUDFLARED_CMD=C:\Program Files (x86)\cloudflared\cloudflared.exe"
        ) else if exist "C:\Program Files\cloudflared\cloudflared.exe" (
            set "CLOUDFLARED_CMD=C:\Program Files\cloudflared\cloudflared.exe"
        )
    )
    start "Dondocca - Cloudflare Tunnel (Render)" cmd /k "chcp 65001 >nul && echo ============================================================ && echo   COPIE A URL https://....trycloudflare.com ABAIXO && echo   E COLE EM EVOLUTION_API_URL NO RENDER && echo   (Dica: preencha NGROK_DOMAIN no .env para URL fixa!) && echo ============================================================ && echo. && "%CLOUDFLARED_CMD%" tunnel --protocol http2 --url http://localhost:8080"
)

echo.
echo [OK] As duas janelas foram abertas!
echo      Nao feche as janelas enquanto o WhatsApp estiver em uso.
echo.
timeout /t 5 >nul
exit /b 0
