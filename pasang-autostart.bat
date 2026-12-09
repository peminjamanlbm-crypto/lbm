@echo off
setlocal
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
  echo [INFO] Meminta izin Administrator...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo ============================================================
echo   PASANG AUTOSTART SERVER LBM MHMTQ
echo ============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0pasang-autostart.ps1"
if errorlevel 1 (
  echo.
  echo [GAGAL] Pemasangan autostart gagal. Periksa pesan di atas.
  pause
  exit /b 1
)

echo.
pause
