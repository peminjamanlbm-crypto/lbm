@echo off
setlocal
cd /d "%~dp0"
if not exist "logs" mkdir "logs"
set "LOG=%~dp0logs\server.log"

for %%A in ("%LOG%") do if %%~zA GTR 5242880 move /y "%LOG%" "%LOG%.old" >nul 2>&1

echo [%date% %time%] --- Mulai server otomatis (folder: %~dp0) --- >> "%LOG%"

rem Drive data kadang belum siap beberapa saat setelah komputer menyala.
set /a WAIT=0
:wait_project
if exist "%~dp0package.json" goto project_ready
set /a WAIT+=1
if %WAIT% geq 60 (
  echo [%date% %time%] [GAGAL] Folder proyek tidak siap setelah 5 menit. >> "%LOG%"
  exit /b 1
)
ping -n 6 127.0.0.1 >nul
goto wait_project
:project_ready

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if not errorlevel 1 (
  echo [%date% %time%] Port 3002 sudah dipakai, start dilewati. >> "%LOG%"
  exit /b 0
)

set "NPM="
for /f "delims=" %%I in ('where npm.cmd 2^>nul') do if not defined NPM set "NPM=%%I"
if not defined NPM if exist "%ProgramFiles%\nodejs\npm.cmd" set "NPM=%ProgramFiles%\nodejs\npm.cmd"
if not defined NPM (
  echo [%date% %time%] [GAGAL] npm.cmd tidak ditemukan di PATH maupun %ProgramFiles%\nodejs. >> "%LOG%"
  exit /b 1
)
echo [%date% %time%] npm: %NPM% >> "%LOG%"

if not exist "node_modules" (
  echo [%date% %time%] node_modules tidak ada, menjalankan npm install... >> "%LOG%"
  call "%NPM%" install >> "%LOG%" 2>&1
  if errorlevel 1 (
    echo [%date% %time%] [GAGAL] npm install tidak berhasil. >> "%LOG%"
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo [%date% %time%] dist belum ada, menjalankan npm run build... >> "%LOG%"
  call "%NPM%" run build >> "%LOG%" 2>&1
  if errorlevel 1 (
    echo [%date% %time%] [GAGAL] build tidak berhasil. >> "%LOG%"
    exit /b 1
  )
)

echo [%date% %time%] npm start >> "%LOG%"
call "%NPM%" start >> "%LOG%" 2>&1
set "RC=%errorlevel%"
echo [%date% %time%] --- Server berhenti (exit %RC%) --- >> "%LOG%"
exit /b %RC%
