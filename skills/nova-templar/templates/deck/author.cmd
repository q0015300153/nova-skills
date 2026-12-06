@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File author.ps1
if errorlevel 1 pause
