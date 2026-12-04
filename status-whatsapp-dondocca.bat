@echo off
chcp 65001 >nul
title Dondocca - Status WhatsApp em Segundo Plano
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0whatsapp-worker\scripts\status-background.ps1"
pause
