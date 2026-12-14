@echo off
rem Bunyan - start the platform on this computer (double-click this file).
rem Needs Node.js 20 or newer (https://nodejs.org). The first start installs and builds what is missing.
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
rem Local run: the keys are generated once and kept in the data folder.
set BUNYAN_ALLOW_GENERATED_KEYS=true
rem Optional: connect the language model (Ollama Cloud) by setting these two lines, then remove "rem".
rem set BUNYAN_AI_KEY=your-key
rem set BUNYAN_AI_MODEL=gemma4:31b
node scripts\start.mjs
pause
