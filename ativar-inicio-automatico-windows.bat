@echo off
chcp 65001 >nul
title Dondocca - Ativar Inicio Automatico no Windows
set "TARGET=%~dp0iniciar-whatsapp-segundo-plano.vbs"
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SHORTCUT=%STARTUP_DIR%\Dondocca-WhatsApp-Segundo-Plano.lnk"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('%SHORTCUT%'); $sc.TargetPath = '%TARGET%'; $sc.WorkingDirectory = '%~dp0'; $sc.Description = 'Inicia o Dondocca WhatsApp Worker e Ngrok em segundo plano'; $sc.Save()"

if exist "%SHORTCUT%" (
    echo [OK] Inicio automatico ativado com sucesso!
    echo      Atalho criado em: %SHORTCUT%
    echo      A partir de agora o WhatsApp Dondocca sobe sozinho em segundo plano ao ligar o Windows.
) else (
    echo [ERRO] Nao foi possivel criar o atalho no Inicializar do Windows.
)
echo.
pause
