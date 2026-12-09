@echo off
setlocal
cd /d "%~dp0"
title Server LBM MHMTQ - Uji Manual
chcp 65001 >nul

echo ============================================================
echo   SERVER LOKAL LBM MHMTQ - MODE UJI MANUAL (npm start)
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [GAGAL] Node.js tidak ditemukan di PATH.
  echo         Install Node.js terlebih dahulu, lalu jalankan ulang file ini.
  echo.
  pause
  exit /b 1
)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if not errorlevel 1 (
  echo [INFO] Port 3002 sudah dipakai, kemungkinan server sedang berjalan.
  echo        Buka saja: http://localhost:3002
  echo        Hentikan server lama dulu jika ingin menjalankan ulang file ini.
  echo.
  pause
  exit /b 0
)

if not exist "node_modules" (
  echo [INFO] Folder node_modules belum ada. Menjalankan npm install...
  call npm install
  if errorlevel 1 (
    echo [GAGAL] npm install tidak berhasil.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo [INFO] Hasil build belum ada. Menjalankan npm run build...
  call npm run build
  if errorlevel 1 (
    echo [GAGAL] Build gagal.
    pause
    exit /b 1
  )
)

echo.
echo [INFO] Server berjalan di port 3002.
echo        Di komputer ini : http://localhost:3002
echo        Dari HP / LAN    : http://IP-KOMPUTER:3002
echo        Tekan Ctrl+C untuk menghentikan server.
echo.
call npm start

echo.
echo [INFO] Server berhenti (exit code %errorlevel%).
pause
