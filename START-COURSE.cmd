@echo off
title REST API Developer Course
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed.
  echo  Install the LTS version from https://nodejs.org and then run this file again.
  echo.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)
echo.
echo  Starting the course... keep this window open while you study.
echo  Close it (or press Ctrl+C) to stop.
echo.
node course\launch.js
pause
