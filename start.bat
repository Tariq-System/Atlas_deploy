@echo off
rem ATLAS - start the platform on this computer (double-click this file).
rem Needs Node.js 20 or newer (https://nodejs.org). The first start installs and builds what is missing.
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
node scripts\start.mjs
pause
