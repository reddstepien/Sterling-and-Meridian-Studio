# Installs the official Claude and ChatGPT command-line tools if missing, signs you in, then starts Sterling.
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "User") + ";" + [Environment]::GetEnvironmentVariable("Path", "Machine") + ";$env:USERPROFILE\.local\bin"
}
function Setup($name, $label, $install, $login) {
    Refresh-Path
    Write-Host "`n=== $label ===" -ForegroundColor Green
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        Write-Host "Installing..."
        powershell -NoProfile -ExecutionPolicy Bypass -Command $install
        Refresh-Path
    }
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        Write-Host "$label did not install. Take a photo of the text above and send it to Claude." -ForegroundColor Red
        return
    }
    Write-Host "Your browser will open. Sign in with your own account."
    & $name @login
    if ($LASTEXITCODE -ne 0) { Write-Host "$label sign-in did not finish." -ForegroundColor Red }
}
Setup "claude" "Claude" "irm https://claude.ai/install.ps1 | iex" @("auth", "login")
Setup "codex" "ChatGPT" "irm https://chatgpt.com/codex/install.ps1 | iex" @("login")
Write-Host "`nDone. Close any open Sterling window (Alt+F4), then press Enter to start it."
Read-Host | Out-Null
Start-Process (Join-Path $PSScriptRoot "Start Sterling.cmd")
