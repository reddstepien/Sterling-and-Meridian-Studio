# Turns clap to open on or off.
param([switch]$Remove)
$link = Join-Path ([Environment]::GetFolderPath("Startup")) "Sterling clap.lnk"
$script = Join-Path $PSScriptRoot "clap.ps1"
# Stop any listener already running.
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like "*\clap.ps1*" -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
if ($Remove) {
    if (Test-Path $link) { Remove-Item -LiteralPath $link }
    Write-Host "Clap to open is off. The microphone listener has stopped."
    return
}
$run = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$shortcut.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$shortcut.Arguments = $run
$shortcut.WindowStyle = 7
$shortcut.Description = "Sterling: two claps to open"
$shortcut.Save()
Start-Process powershell.exe -ArgumentList $run -WindowStyle Hidden
Write-Host "Clap to open is on. It starts each time you sign in to Windows."
Write-Host "Your microphone stays on to hear the claps. Nothing is recorded or sent."
Write-Host "Run 'Test clap' to try it, or 'Remove clap' to turn it off."
