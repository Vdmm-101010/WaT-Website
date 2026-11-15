@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Запуск WaT на http://127.0.0.1:5500
start "" http://127.0.0.1:5500
where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server 5500
) else (
  python -m http.server 5500
)
pause
