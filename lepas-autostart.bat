@echo off
setlocal
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
  echo [INFO] Meminta izin Administrator...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

set "TASKNAME=LBM MHMTQ Server"

echo ============================================================
echo   LEPAS AUTOSTART SERVER LBM MHMTQ
echo ============================================================
echo.

schtasks /Query /TN "%TASKNAME%" >nul 2>&1
if errorlevel 1 (
  echo [INFO] Task "%TASKNAME%" memang belum terpasang.
  pause
  exit /b 0
)

schtasks /End /TN "%TASKNAME%" >nul 2>&1
schtasks /Delete /TN "%TASKNAME%" /F >nul 2>&1
if errorlevel 1 (
  echo [GAGAL] Tidak bisa menghapus task autostart.
  pause
  exit /b 1
)

echo [OK] Autostart dihapus. Server tidak lagi berjalan otomatis saat reboot.
echo      (Jika server sedang berjalan, hentikan lewat Task Manager atau tutup jendelanya.)
echo.
pause
