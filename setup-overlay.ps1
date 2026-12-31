# Fetches Electron, the free program that draws the see-through window, from its official release page.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$version = "45.8.2"
$name = "electron-v$version-win32-x64.zip"
$address = "https://github.com/electron/electron/releases/download/v$version/$name"
# Published by the Electron project in SHASUMS256.txt for this release.
$expected = "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3"
$folder = Join-Path $PSScriptRoot "overlay"
$onC = Join-Path $folder "runtime"
# Drive D keeps the big files when there is one.
$store = $env:STERLING_STORE
if (-not $store) {
    try { $d = New-Object System.IO.DriveInfo "D"; if ($d.IsReady -and $d.DriveType -eq "Fixed") { $store = "D:\Sterling-data" } } catch { }
}
$runtime = $onC
if ($store) { $runtime = Join-Path $store "see-through" }
function Measure-Folder($path) { $all = @(Get-ChildItem $path -Recurse -File); return "$($all.Count) $(($all | Measure-Object Length -Sum).Sum)" }
try {
    if (Test-Path (Join-Path $runtime "electron.exe")) { Write-Host "Already set up, in $runtime. Open Sterling and say: see through"; exit 0 }
    # Set up on C earlier: move it across rather than downloading again.
    if ($runtime -ne $onC -and (Test-Path (Join-Path $onC "electron.exe"))) {
        Write-Host "Moving the see-through files to $runtime ..."
        New-Item -ItemType Directory -Force $store | Out-Null
        $part = "$runtime.part"
        if (Test-Path $part) { Remove-Item $part -Recurse -Force }
        Copy-Item $onC $part -Recurse
        if ((Measure-Folder $part) -ne (Measure-Folder $onC)) { throw "The copy is not complete, so nothing has been removed from C." }
        Rename-Item $part "see-through"
        try { Remove-Item $onC -Recurse -Force } catch { Write-Host "Copied. Close Sterling and delete $onC yourself to get the space back." }
        Write-Host ""
        Write-Host "Done. Sterling will now use the copy on D."
        exit 0
    }
    if ($store) { New-Item -ItemType Directory -Force $store | Out-Null; $zip = Join-Path $store $name } else { $zip = Join-Path $folder $name }
    $free = (New-Object System.IO.DriveInfo ([System.IO.Path]::GetPathRoot($zip))).AvailableFreeSpace
    if ($free -lt 700MB) { throw "This needs about 700 MB free and there is only $([int]($free / 1MB)) MB. Free some space and run this again." }
    Write-Host "Downloading $name (151 MB) from github.com/electron/electron ..."
    Invoke-WebRequest -Uri $address -OutFile $zip -UseBasicParsing
    Write-Host "Checking the download..."
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw "The download does not match the published file, so it has not been opened." }
    Write-Host "Unpacking..."
    Expand-Archive -Path $zip -DestinationPath $runtime -Force
    Write-Host ""
    Write-Host "Done. Close Sterling (Alt+F4), open it again, and say: see through"
} catch {
    Write-Host ""
    Write-Host "Setup did not finish: $($_.Exception.Message)"
    exit 1
} finally {
    if ($zip -and (Test-Path $zip)) { Remove-Item $zip }
}
