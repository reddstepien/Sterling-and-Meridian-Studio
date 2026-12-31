# Puts a Sterling icon on the desktop. Run again if you move this folder.
$desktop = [Environment]::GetFolderPath("Desktop")
$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop "Sterling.lnk"))
$link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$link.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot 'sterling.ps1')`""
$link.WorkingDirectory = $PSScriptRoot
$link.IconLocation = "$(Join-Path $PSScriptRoot 'sterling.ico'),0"
$link.Description = "Sterling OS"
$link.Save()
Write-Host "Sterling is on your desktop."
