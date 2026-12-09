$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$taskName = 'LBM MHMTQ Server'
$target = Join-Path $root 'server-autostart.bat'
$logsDir = Join-Path $root 'logs'
$logPath = Join-Path $logsDir 'server.log'
$installLog = Join-Path $logsDir 'install-autostart.log'
$failed = $false

if (-not (Test-Path -LiteralPath $logsDir)) {
  New-Item -ItemType Directory -Path $logsDir | Out-Null
}

Start-Transcript -Path $installLog -Force | Out-Null

try {
  Write-Host '============================================================'
  Write-Host '  PASANG AUTOSTART SERVER LBM MHMTQ'
  Write-Host '============================================================'
  Write-Host ('  Proyek : ' + $root)
  Write-Host ('  Task   : ' + $taskName)
  Write-Host ''

  if (-not (Test-Path -LiteralPath $target)) {
    throw ('File launcher tidak ditemukan: ' + $target)
  }
  if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json'))) {
    throw 'package.json tidak ditemukan. Jalankan installer dari folder proyek.'
  }

  Write-Host '[1/3] Mendaftarkan task Windows...'
  Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue

  $action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument ('/c ""' + $target + '""') -WorkingDirectory $root
  $trigger = New-ScheduledTaskTrigger -AtStartup -RandomDelay (New-TimeSpan -Seconds 30)
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)

  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Server lokal LBM MHMTQ port 3002 otomatis saat komputer menyala.' -Force | Out-Null

  $installed = Get-ScheduledTask -TaskName $taskName -ErrorAction Stop
  if (-not $installed) {
    throw 'Task tidak ditemukan setelah pendaftaran.'
  }
  Write-Host ('[OK] Task terpasang. Status: ' + $installed.State)

  Write-Host '[2/3] Mengizinkan port 3002 di Windows Firewall...'
  try {
    Remove-NetFirewallRule -DisplayName 'LBM MHMTQ Server 3002' -ErrorAction SilentlyContinue
    New-NetFirewallRule -DisplayName 'LBM MHMTQ Server 3002' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3002 -Profile Any | Out-Null
    Write-Host '[OK] Port 3002 diizinkan.'
  } catch {
    Write-Warning ('Gagal mengatur firewall: ' + $_.Exception.Message)
  }

  Write-Host '[3/3] Selesai.'
  Write-Host ''
  Write-Host ('Log server: ' + $logPath)
  Write-Host 'Server akan otomatis berjalan setiap komputer dinyalakan (tanpa perlu login).'
  Write-Host 'Uji sekarang tanpa reboot:  schtasks /Run /TN "LBM MHMTQ Server"'
  Write-Host 'Untuk melepas autostart: jalankan lepas-autostart.bat'
} catch {
  $failed = $true
  Write-Host ''
  Write-Host ('[GAGAL] ' + $_.Exception.Message)
  Write-Host ('Lokasi  : ' + $_.InvocationInfo.PositionMessage)
  Write-Host ('Detail  : ' + $_.ScriptStackTrace)
} finally {
  Stop-Transcript | Out-Null
}

if ($failed) {
  exit 1
}
