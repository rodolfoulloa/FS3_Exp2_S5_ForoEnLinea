@echo off
rem Levanta Agora en local, sin Docker (los 3 microservicios y el frontend).
rem Se puede ejecutar con doble clic o desde cualquier terminal: no depende de la
rem politica de ejecucion de PowerShell, que por defecto bloquea los .ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar-local.ps1" %*
