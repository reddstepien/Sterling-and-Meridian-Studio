# Serves Sterling to this PC only and opens it as its own full-screen window.
$url = "http://localhost:8765/"
# The launcher runs hidden, so anything you need to know has to appear in a box.
function Tell($text) {
    Write-Host $text
    if (-not $env:STERLING_NO_WINDOW) { [void](New-Object -ComObject WScript.Shell).Popup($text, 0, "Sterling", 48) }
}
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }
$edgeArguments = "--app=$url", "--start-fullscreen", "--autoplay-policy=no-user-gesture-required", "--no-first-run", "--user-data-dir=`"$env:LOCALAPPDATA\JarvisScreen`"", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() } catch {
    # Already running: bring up its window again instead of failing silently.
    $running = $false
    try { $running = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5).Content -match "<title>[^<]*Sterling" } catch { }
    if ($running -and -not $env:STERLING_NO_WINDOW) { Start-Process $edge -ArgumentList $edgeArguments; exit 0 }
    if ($running) { Write-Host "Sterling is already running."; exit 0 }
    Tell "Sterling could not start. Something else is using its address. If an old Jarvis or Sterling window is open, close it (Alt+F4) and try again. If not, restart the PC."
    exit 1
}
$token = [guid]::NewGuid().ToString()
$window = $null
if (-not $env:STERLING_NO_WINDOW) {
    if (-not (Test-Path $edge)) { Tell "Sterling needs Microsoft Edge, and I could not find it."; $listener.Stop(); exit 1 }
    $window = Start-Process $edge -PassThru -ArgumentList $edgeArguments
}
# Only these programs can be opened.
$apps = @{ notepad = "notepad.exe"; calc = "calc.exe"; word = "winword.exe"; vscode = "$env:LOCALAPPDATA\Programs\Microsoft VS Code\Code.exe" }
if (-not (Test-Path $apps.vscode)) { $apps.vscode = "$env:ProgramFiles\Microsoft VS Code\Code.exe" }
$sites = @{ youtube = "https://www.youtube.com"; google = "https://www.google.com"; gmail = "https://mail.google.com"; calendar = "https://calendar.google.com"; spotify = "https://open.spotify.com"; netflix = "https://www.netflix.com"; github = "https://github.com"; claude = "https://claude.ai"; chatgpt = "https://chatgpt.com"; instagram = "https://www.instagram.com"; tiktok = "https://www.tiktok.com"; tab = "https://www.google.com"; amazon = "https://www.amazon.co.uk"; bbc = "https://www.bbc.co.uk/news"; reddit = "https://www.reddit.com"; ebay = "https://www.ebay.co.uk"; whatsapp = "https://web.whatsapp.com"; discord = "https://discord.com/app"; notion = "https://www.notion.so"; canva = "https://www.canva.com"; outlook = "https://outlook.live.com"; drive = "https://drive.google.com"; x = "https://x.com" }
# Turns "site:youtube" or "search:google:words" into an address. Anything else gives nothing.
function Get-WebAddress($name) {
    if ($name -cmatch '^site:([a-z]+)$') { return $sites[$Matches[1]] }
    # A spoken domain such as bbc.co.uk. Always https; no spaces, ports, user names or bare numbers.
    if ($name -cmatch '^url:([a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(/[A-Za-z0-9._~/%-]*)?)$') { return "https://" + $Matches[1] }
    if ($name -cmatch '^search:(google|youtube):(.{1,200})$') {
        $words = [uri]::EscapeDataString($Matches[2])
        if ($Matches[1] -eq "youtube") { return "https://www.youtube.com/results?search_query=$words" }
        return "https://www.google.com/search?q=$words"
    }
    return $null
}
# Public live streams only: reads YouTube's search page, filtered to what is live now.
function Read-LiveResults($html) {
    $seen = @{}
    $list = @()
    $pattern = '"videoRenderer":\{"videoId":"([\w-]{11})".*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"'
    foreach ($m in [regex]::Matches($html, $pattern, "Singleline")) {
        $id = $m.Groups[1].Value
        if ($seen.ContainsKey($id)) { continue }
        $seen[$id] = $true
        $title = ConvertFrom-Json ('"' + $m.Groups[2].Value + '"')
        $list += @{ id = $id; title = $title }
        if ($list.Count -ge 8) { break }
    }
    return ,$list
}
function Find-Live($what, [switch]$Video) {
    $ProgressPreference = "SilentlyContinue"
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    # SOCS=CAI is YouTube's "reject all" cookie choice, so it sends results instead of a consent page.
    $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $session.Cookies.Add((New-Object System.Net.Cookie("SOCS", "CAI", "/", ".youtube.com")))
    if ($Video) { $words = [uri]::EscapeDataString($what); $filter = "" }
    else { $words = [uri]::EscapeDataString("$what live cam"); $filter = "&sp=EgJAAQ%253D%253D" }
    $page = Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 -WebSession $session -Headers @{ "Accept-Language" = "en-GB" } -Uri "https://www.youtube.com/results?search_query=$words$filter&gl=GB&hl=en"
    return ,(Read-LiveResults $page.Content)
}
# The browser inside Sterling: a second Edge with no window and its own profile, driven by the page.
$browserPort = 9334
$helper = $null
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }
if ($env:STERLING_BROWSER) { $edge = $env:STERLING_BROWSER }
function New-BrowserTab {
    $api = "http://127.0.0.1:$browserPort/json"
    try { $null = Invoke-RestMethod "$api/version" -TimeoutSec 2 }
    catch {
        $settings = "--headless=new", "--hide-scrollbars", "--remote-debugging-port=$browserPort", "--remote-allow-origins=http://localhost:8765", "--no-first-run", "--user-data-dir=`"$(Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'SterlingBrowser')`""
        if ($env:STERLING_BROWSER_ARGS) { $settings += $env:STERLING_BROWSER_ARGS -split " " }
        $script:helper = Start-Process $edge -PassThru -ArgumentList ($settings + "about:blank")
        foreach ($try in 1..30) { Start-Sleep -Milliseconds 400; try { $null = Invoke-RestMethod "$api/version" -TimeoutSec 2; break } catch {} }
    }
    return (Invoke-RestMethod -Method Put "$api/new?about:blank" -TimeoutSec 5).webSocketDebuggerUrl
}
$persona = "You are Sterling, a calm British assistant. Address the user as sir, sparingly. Answer in a few short sentences of plain text unless asked for detail. You cannot do anything yourself, so never claim to have done something; if the request gives you DO: forms, use them."
$work = Join-Path $env:TEMP "sterling-empty"
New-Item -ItemType Directory -Force -Path $work | Out-Null

function Find-Tool($name, $fallback) {
    $found = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { return $found.Source }
    if (Test-Path $fallback) { return $fallback }
    return $null
}

# Runs the official command-line tool, signed in with the user's own subscription.
# The specialist board. Only these fixed descriptions can be chosen; the page just sends a name.
$roles = @{
    sterling = "You coordinate a team of specialists. When you are given their answers, check them like an editor: say what is wrong, risky or unsupported, say where they disagree, then give one clear recommendation."
    atlas  = "For this answer you are Atlas, the business strategy and money specialist: pricing, offers, finding clients and cash flow. Be blunt and commercial, show the sums when money is involved, never invent figures, and name the main risk."
    harvey = "For this answer you are Harvey, the negotiation, recruitment and employment specialist: client messages, chasing payment, objections, hiring and contract wording. Be precise, give wording that can be sent as written, and say when something needs a real solicitor."
    nexus  = "For this answer you are Nexus, the AI, automation and technical specialist: websites, tools, automations and fixing errors. Prefer the simplest thing that works, give numbered steps, and say what could break."
    titan  = "For this answer you are Titan, the fitness, nutrition and recovery specialist: training around the gym and football, food and sleep. Favour safe, steady, evidence-based advice, never extreme diets or training, and say when a doctor or physio should look."
}

# ---- Files: everything stays inside one folder, on drive D when there is one ----
function Get-Store {
    $root = if ($env:STERLING_STORE) { $env:STERLING_STORE } elseif (Test-Path "D:\") { "D:\Sterling-data\Files" } else { Join-Path ([Environment]::GetFolderPath("MyDocuments")) "Sterling Files" }
    if (-not (Test-Path -LiteralPath $root)) { [void](New-Item -ItemType Directory -Path $root -Force) }
    return (Get-Item -LiteralPath $root).FullName
}
# A single name with nothing in it that could step outside the folder.
function Get-SafeName($name) {
    $clean = ([string]$name -replace '[\\/:*?"<>|\x00-\x1f]', " " -replace "\s+", " ").Trim().Trim(".").Trim()
    if ($clean.Length -gt 100) { $ext = [System.IO.Path]::GetExtension($clean); if ($ext.Length -gt 12) { $ext = "" }; $clean = $clean.Substring(0, 100 - $ext.Length).Trim() + $ext }
    if (-not $clean -or $clean -match "^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$") { throw "That name cannot be used." }
    return $clean
}
function Get-FolderPath($folder) {
    $path = Get-Store
    foreach ($part in ([string]$folder -split "/")) { if ($part) { $path = Join-Path $path (Get-SafeName $part) } }
    return $path
}
# Never write over something already there.
function Get-FreePath($dir, $name) {
    $path = Join-Path $dir $name
    $base = [System.IO.Path]::GetFileNameWithoutExtension($name); $ext = [System.IO.Path]::GetExtension($name)
    for ($i = 2; (Test-Path -LiteralPath $path); $i++) { $path = Join-Path $dir "$base ($i)$ext" }
    return $path
}
function Invoke-Files($order) {
    $root = Get-Store
    $dir = Get-FolderPath $order.folder
    $folder = (@([string]$order.folder -split "/" | Where-Object { $_ } | ForEach-Object { Get-SafeName $_ }) -join "/")
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
        if ($order.do -ne "save") { throw "There is no folder called $folder." }
        [void](New-Item -ItemType Directory -Path $dir -Force)
    }
    if ($order.do -eq "list") {
        $items = @(Get-ChildItem -LiteralPath $dir | Sort-Object @{ Expression = { -not $_.PSIsContainer } }, Name | Select-Object -First 500 | ForEach-Object { @{ name = $_.Name; folder = [bool]$_.PSIsContainer; size = [long]$(if ($_.PSIsContainer) { 0 } else { $_.Length }) } })
        return @{ folder = $folder; where = $dir; items = $items }
    }
    $name = Get-SafeName $order.name
    $path = Join-Path $dir $name
    if ($order.do -eq "mkdir") {
        if (-not (Test-Path -LiteralPath $path)) { [void](New-Item -ItemType Directory -Path $path) }
        return @{ name = $name }
    }
    if ($order.do -eq "save") {
        if ([System.IO.Path]::GetExtension($path) -notin ".txt", ".csv", ".md") { throw "I only write text files." }
        # A newer copy of the same thing: the old one goes to the Bin, so nothing is lost.
        if ($order.replace -and (Test-Path -LiteralPath $path -PathType Leaf)) {
            if ([System.IO.File]::ReadAllText($path) -ceq [string]$order.text) { return @{ name = $name } }
            $bin = Join-Path $root "Bin"
            if (-not (Test-Path -LiteralPath $bin)) { [void](New-Item -ItemType Directory -Path $bin) }
            Move-Item -LiteralPath $path -Destination (Get-FreePath $bin $name)
        }
        $path = Get-FreePath $dir $name
        [System.IO.File]::WriteAllText($path, [string]$order.text, (New-Object System.Text.UTF8Encoding $true))
        return @{ name = (Split-Path $path -Leaf) }
    }
    if (-not (Test-Path -LiteralPath $path)) { throw "I cannot find $name." }
    if ($order.do -eq "bin") {
        $bin = Join-Path $root "Bin"
        if (-not (Test-Path -LiteralPath $bin)) { [void](New-Item -ItemType Directory -Path $bin) }
        if ($path -eq $bin) { throw "That is the Bin itself." }
        Move-Item -LiteralPath $path -Destination (Get-FreePath $bin $name)
        return @{ name = $name }
    }
    if ($order.do -eq "open") {
        $file = Get-Item -LiteralPath $path
        $ext = $file.Extension.ToLower()
        if ($ext -in ".txt", ".md", ".csv" -and $file.Length -lt 500KB) { return @{ text = [string][System.IO.File]::ReadAllText($file.FullName) } }
        $pictures = @{ ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"; ".gif" = "image/gif"; ".webp" = "image/webp" }
        if ($pictures.ContainsKey($ext) -and $file.Length -lt 8MB) { return @{ picture = "data:$($pictures[$ext]);base64," + [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($file.FullName)) } }
        # Programs and scripts are kept but never run from here.
        if ($openable -notcontains $ext) { throw "I will keep that file, but I do not open that kind." }
        if (-not $env:STERLING_NO_WINDOW) { Invoke-Item -LiteralPath $file.FullName }
        return @{ said = "Opening $name." }
    }
    throw "I cannot do that with files."
}
function Save-Upload($request) {
    $dir = Get-FolderPath ([Uri]::UnescapeDataString([string]$request.Headers["X-Folder"]))
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) { throw "That folder is gone." }
    if ($request.ContentLength64 -gt 200MB) { throw "That file is over 200 MB." }
    $path = Get-FreePath $dir (Get-SafeName ([Uri]::UnescapeDataString([string]$request.Headers["X-Name"])))
    $out = [System.IO.File]::Create($path)
    try { $request.InputStream.CopyTo($out) } finally { $out.Close() }
    return @{ name = (Split-Path $path -Leaf) }
}

# ---- Your computer: only the actions written here, nothing is ever run as a command ----
$openable = ".pdf .doc .docx .xls .xlsx .csv .ppt .pptx .txt .md .rtf .png .jpg .jpeg .gif .webp .mp3 .wav .mp4 .mov".Split(" ")
# Typing or acting here could run commands or give away passwords.
$offLimits = "^(cmd|powershell|pwsh|windowsterminal|wt|conhost|mintty|bash|wsl|regedit|mmc|taskmgr|keepass.*|1password|bitwarden|lastpass|dashlane)$"
function Find-File($name) {
    $folders = if ($env:STERLING_FILES) { @($env:STERLING_FILES) } else { @("Desktop", "MyDocuments", "MyPictures", "MyVideos", "MyMusic" | ForEach-Object { [Environment]::GetFolderPath($_) }) + (Join-Path $env:USERPROFILE "Downloads") }
    $folders = @($folders) + @(Get-Store) | Where-Object { Test-Path $_ }
    $words = @($name.ToLower() -split "\s+" | Where-Object { $_ })
    if (-not $words.Count) { return $null }
    Get-ChildItem -Path $folders -File -Recurse -Depth 3 -ErrorAction SilentlyContinue |
        Where-Object { $file = $_; $openable -contains $file.Extension.ToLower() -and -not @($words | Where-Object { -not $file.Name.ToLower().Contains($_) }).Count } |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
}
function Find-App($name) {
    $folders = if ($env:STERLING_MENU) { @($env:STERLING_MENU) } else { @("$env:ProgramData\Microsoft\Windows\Start Menu\Programs", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs") }
    $want = $name.ToLower().Trim()
    if ($want.Length -lt 2) { return $null }
    $all = @(Get-ChildItem -Path $folders -Filter *.lnk -Recurse -ErrorAction SilentlyContinue |
        Where-Object { $_.BaseName -notmatch "uninstall|command prompt|powershell|terminal|registry|run$|git bash|developer" })
    $hit = $all | Where-Object { $_.BaseName.ToLower() -eq $want } | Select-Object -First 1
    if (-not $hit) { $hit = $all | Where-Object { $_.BaseName.ToLower().Contains($want) } | Sort-Object { $_.BaseName.Length } | Select-Object -First 1 }
    return $hit
}
function Find-Program($name) {
    $want = $name.ToLower().Trim()
    if ($want.Length -lt 2) { return $null }
    $seen = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle })
    $hit = $seen | Where-Object { $_.ProcessName.ToLower() -eq $want } | Select-Object -First 1
    if (-not $hit) { $hit = $seen | Where-Object { $_.MainWindowTitle.ToLower().Contains($want) -or $_.ProcessName.ToLower().Contains($want) } | Select-Object -First 1 }
    return $hit
}
# SendKeys reads some characters as keys, so those are wrapped to be typed as themselves.
function ConvertTo-Keys($text) { return [regex]::Replace(($text -replace "[\x00-\x1f]", " "), "[+^%~(){}\[\]]", '{$0}') }
function Invoke-Pc($do, $arg) {
    $keys = @{ "volume-up" = 0xAF; "volume-down" = 0xAE; "volume-mute" = 0xAD; "media-play" = 0xB3; "media-next" = 0xB0; "media-previous" = 0xB1 }
    $plain = @("lock", "desktop", "shutdown", "restart", "sleep", "cancel-shutdown")
    $windowed = @("focus", "close", "minimise", "maximise", "snap-left", "snap-right", "type")
    if (-not ($keys.ContainsKey($do) -or $plain -contains $do -or $windowed -contains $do -or $do -eq "app" -or $do -eq "file")) { return @(400, "I cannot do that one.") }
    if ($arg.Length -gt 600) { return @(400, "That is too long.") }
    if ($do -eq "file") {
        $file = Find-File $arg
        if (-not $file) { return @(404, "I could not find a document or picture called $arg.") }
        if (-not $env:STERLING_NO_WINDOW) { Invoke-Item -LiteralPath $file.FullName }
        return @(200, "Opening $($file.Name).")
    }
    if ($do -eq "app") {
        $app = Find-App $arg
        if (-not $app) { return @(404, "I could not find an app called $arg.") }
        if (-not $env:STERLING_NO_WINDOW) { Start-Process -FilePath $app.FullName }
        return @(200, "Opening $($app.BaseName).")
    }
    $words = @{ "volume-up" = "Louder."; "volume-down" = "Quieter."; "volume-mute" = "Done."; "media-play" = "Done."; "media-next" = "Next one."; "media-previous" = "Going back."; lock = "Locking."; desktop = "Your desktop."; shutdown = "Shutting down in thirty seconds. Say cancel shutdown to stop it."; restart = "Restarting in thirty seconds. Say cancel restart to stop it."; sleep = "Goodnight."; "cancel-shutdown" = "Cancelled." }
    if ($env:STERLING_NO_WINDOW) { return @(200, "Would do $do $($arg -replace "`n", ' / ')".Trim()) }
    Use-Desktop
    if ($keys.ContainsKey($do)) {
        $times = if ($do -like "volume-u*" -or $do -like "volume-d*") { 5 } else { 1 }
        for ($i = 0; $i -lt $times; $i++) { [Sterling.Win]::keybd_event($keys[$do], 0, 0, [UIntPtr]::Zero); [Sterling.Win]::keybd_event($keys[$do], 0, 2, [UIntPtr]::Zero) }
    }
    elseif ($do -eq "lock") { Start-Process rundll32.exe "user32.dll,LockWorkStation" }
    elseif ($do -eq "desktop") { (New-Object -ComObject Shell.Application).MinimizeAll() }
    elseif ($do -eq "shutdown") { Start-Process shutdown.exe "/s /t 30" -WindowStyle Hidden }
    elseif ($do -eq "restart") { Start-Process shutdown.exe "/r /t 30" -WindowStyle Hidden }
    elseif ($do -eq "cancel-shutdown") { Start-Process shutdown.exe "/a" -WindowStyle Hidden }
    elseif ($do -eq "sleep") { [void][System.Windows.Forms.Application]::SetSuspendState("Suspend", $false, $false) }
    else {
        $name = $arg; $text = ""
        if ($do -eq "type") { $name, $text = $arg -split "`n", 2 }
        $program = Find-Program $name
        if (-not $program) { return @(404, "I cannot see an open window called $name.") }
        if ($program.ProcessName -match $offLimits -or ($do -eq "type" -and $program.MainWindowTitle -match "sign.?in|log.?in|password|bank|checkout|payment")) { return @(403, "I will not do that in that window, sir.") }
        $handle = $program.MainWindowHandle
        if ($do -eq "close") { [void]$program.CloseMainWindow(); return @(200, "Asked $($program.ProcessName) to close.") }
        if ($do -eq "minimise") { [void][Sterling.Win]::ShowWindow($handle, 6); return @(200, "Minimised.") }
        if ([Sterling.Win]::IsIconic($handle)) { [void][Sterling.Win]::ShowWindow($handle, 9) }
        [void](New-Object -ComObject WScript.Shell).AppActivate($program.Id)
        [void][Sterling.Win]::SetForegroundWindow($handle)
        if ($do -eq "maximise") { [void][Sterling.Win]::ShowWindow($handle, 3) }
        elseif ($do -like "snap-*") {
            [void][Sterling.Win]::ShowWindow($handle, 9)
            $area = [System.Windows.Forms.Screen]::FromHandle($handle).WorkingArea
            $half = [int]($area.Width / 2)
            $left = if ($do -eq "snap-left") { $area.X } else { $area.X + $half }
            [void][Sterling.Win]::MoveWindow($handle, $left, $area.Y, $half, $area.Height, $true)
        }
        elseif ($do -eq "type") {
            Start-Sleep -Milliseconds 250
            [System.Windows.Forms.SendKeys]::SendWait((ConvertTo-Keys $text))
            return @(200, "Typed into $($program.ProcessName). I have not pressed Enter.")
        }
        return @(200, "Done.")
    }
    return @(200, $words[$do])
}

# ---- Sterling's window and the monitors (Windows only) ----
function Use-Desktop {
    if (-not ("Sterling.Win" -as [type])) {
        Add-Type -Namespace Sterling -Name Win -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int cmd);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsIconic(System.IntPtr h);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr h);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool MoveWindow(System.IntPtr h, int x, int y, int w, int ht, bool repaint);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool GetWindowRect(System.IntPtr h, out RECT r);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern int GetWindowLong(System.IntPtr h, int index);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern int SetWindowLong(System.IntPtr h, int index, int value);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(System.IntPtr h, uint key, byte alpha, uint flags);
[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, System.UIntPtr extra);
public struct RECT { public int Left, Top, Right, Bottom; }
"@
        [void][Sterling.Win]::SetProcessDPIAware()
    }
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
}
function Find-Window {
    # Sterling's Edge has its own profile folder, which tells it apart from your everyday Edge,
    # even when a tab there happens to have "Sterling" in its name.
    $own = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*JarvisScreen*" } | ForEach-Object { [int]$_.ProcessId })
    $found = Get-Process msedge -ErrorAction SilentlyContinue | Where-Object { $own -contains $_.Id -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if (-not $found) { $found = Get-Process msedge -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match "^Sterling OS" } | Select-Object -First 1 }
    if (-not $found) { throw "I cannot find my own window." }
    return $found.MainWindowHandle
}
# A picture of every monitor, taken with Sterling out of the way. Only ever on request.
function Get-ScreenPicture {
    Use-Desktop
    $mine = Find-Window
    # In see-through mode the main window is already out of the way, and should stay there.
    $tucked = [Sterling.Win]::IsIconic($mine)
    [void][Sterling.Win]::ShowWindow($mine, 6)
    try {
        Start-Sleep -Milliseconds 700
        $all = [System.Windows.Forms.SystemInformation]::VirtualScreen
        $full = New-Object System.Drawing.Bitmap($all.Width, $all.Height)
        $draw = [System.Drawing.Graphics]::FromImage($full)
        $draw.CopyFromScreen($all.Location, [System.Drawing.Point]::Empty, $all.Size)
        $draw.Dispose()
    } finally {
        if (-not $tucked) {
            [void][Sterling.Win]::ShowWindow($mine, 9)
            [void][Sterling.Win]::SetForegroundWindow($mine)
        }
    }
    # Small enough to send quickly, large enough to read.
    $scale = [Math]::Min(1.0, 2200.0 / $full.Width)
    $small = New-Object System.Drawing.Bitmap($full, [int]($full.Width * $scale), [int]($full.Height * $scale))
    $file = Join-Path $work ("screen-" + [guid]::NewGuid().ToString("N") + ".jpg")
    $small.Save($file, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $small.Dispose(); $full.Dispose()
    return $file
}
# "span" covers both monitors, "other" moves to the next one, "one" goes back to filling a single monitor.
function Set-SterlingWindow($how) {
    Use-Desktop
    $mine = Find-Window
    # "glass 60" lets what is behind Sterling show through. Never below 35, so it cannot disappear.
    if ($how -match "^glass (\d{2,3})$") {
        $percent = [Math]::Min(100, [Math]::Max(35, [int]$Matches[1]))
        [void][Sterling.Win]::SetWindowLong($mine, -20, ([Sterling.Win]::GetWindowLong($mine, -20) -bor 0x80000))
        [void][Sterling.Win]::SetLayeredWindowAttributes($mine, 0, [byte][Math]::Round($percent * 2.55), 2)
        return
    }
    $screens = [System.Windows.Forms.Screen]::AllScreens
    if ($screens.Count -lt 2 -and $how -ne "one") { throw "I can only see one monitor, sir." }
    $now = [System.Windows.Forms.Screen]::FromHandle($mine)
    $rect = New-Object Sterling.Win+RECT
    [void][Sterling.Win]::GetWindowRect($mine, [ref]$rect)
    $full = ($rect.Right - $rect.Left) -eq $now.Bounds.Width -and ($rect.Bottom - $rect.Top) -eq $now.Bounds.Height
    [void][Sterling.Win]::SetForegroundWindow($mine)
    # A full-screen window cannot be moved, so leave full screen first (the F11 key).
    if ($full) { [Sterling.Win]::keybd_event(0x7A, 0, 0, [UIntPtr]::Zero); [Sterling.Win]::keybd_event(0x7A, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 500 }
    [void][Sterling.Win]::ShowWindow($mine, 9)
    if ($how -eq "span") {
        $left = ($screens | ForEach-Object { $_.WorkingArea.Left } | Measure-Object -Minimum).Minimum
        $right = ($screens | ForEach-Object { $_.WorkingArea.Right } | Measure-Object -Maximum).Maximum
        $top = ($screens | ForEach-Object { $_.WorkingArea.Top } | Measure-Object -Maximum).Maximum
        $bottom = ($screens | ForEach-Object { $_.WorkingArea.Bottom } | Measure-Object -Minimum).Minimum
        [void][Sterling.Win]::MoveWindow($mine, $left, $top, $right - $left, $bottom - $top, $true)
        return
    }
    $target = $now
    if ($how -eq "other") { $target = $screens | Where-Object { $_.DeviceName -ne $now.DeviceName } | Select-Object -First 1 }
    $area = $target.WorkingArea
    [void][Sterling.Win]::MoveWindow($mine, $area.Left, $area.Top, $area.Width, $area.Height, $true)
    Start-Sleep -Milliseconds 300
    [Sterling.Win]::keybd_event(0x7A, 0, 0, [UIntPtr]::Zero); [Sterling.Win]::keybd_event(0x7A, 0, 2, [UIntPtr]::Zero)
}

# ---- The see-through layer ----
$layer = @{ on = $false; process = $null; seen = $false; state = ""; orders = New-Object System.Collections.ArrayList }
$layerHome = Join-Path $PSScriptRoot "overlay"
function Stop-Layer {
    if ($layer.process -and -not $layer.process.HasExited) { Stop-Process -Id $layer.process.Id -ErrorAction SilentlyContinue }
    $layer.on = $false; $layer.process = $null; $layer.state = ""; $layer.orders.Clear()
    if ($layer.seen -and -not $env:STERLING_NO_WINDOW) {
        try { Use-Desktop; $mine = Find-Window; [void][Sterling.Win]::ShowWindow($mine, 9); [void][Sterling.Win]::SetForegroundWindow($mine) } catch { Write-Host $_ }
    }
    $layer.seen = $false
}
function Read-Body($request) { return (New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)).ReadToEnd() }

# Starts the tool and returns straight away, so Sterling keeps working while the answer is written.
function Start-Model($model, $question, $speed, $agent, $stream, $web, $picture) {
    $who = $persona
    if ($agent -and $roles.ContainsKey($agent)) { $who = "$persona $($roles[$agent])" }
    $out = Join-Path $work ("answer-" + [guid]::NewGuid().ToString("N") + ".txt")
    if ($model -eq "claude") {
        $exe = Find-Tool "claude" "$env:USERPROFILE\.local\bin\claude.exe"
        $arguments = "-p --tools `"`" --strict-mcp-config --disable-slash-commands --no-session-persistence --system-prompt `"$who`""
        # Haiku is the fast Claude model; otherwise the account's usual one.
        if ($speed -eq "quick") { $arguments += " --model haiku" }
        # A research step in a job may search the web. Search only: it cannot open addresses or touch this PC.
        if ($web) { $arguments = $arguments.Replace("--tools `"`"", "--tools `"WebSearch`" --allowedTools `"WebSearch`"") }
        # The answer arrives a few words at a time, so it can be shown and spoken as it is written.
        if ($stream) { $arguments += " --output-format stream-json --verbose --include-partial-messages" }
        $text = $question
    } else {
        $exe = Find-Tool "codex" "$env:LOCALAPPDATA\Programs\OpenAI\Codex\bin\codex.exe"
        $arguments = "exec --skip-git-repo-check --sandbox read-only --ephemeral --ignore-user-config -o `"$out`" -"
        if ($speed -eq "quick") { $arguments = "exec -c model_reasoning_effort=low" + $arguments.Substring(4) }
        $text = "$who Do not run commands or read files.`n`n$question"
    }
    if (-not $exe) { throw "The $model command-line tool is not installed. See README.md." }
    if ($picture) {
        if ($model -eq "claude") {
            # The picture travels with the question, so no file tools are needed.
            $data = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($picture))
            Remove-Item $picture -ErrorAction SilentlyContinue
            $content = @(@{ type = "image"; source = @{ type = "base64"; media_type = "image/jpeg"; data = $data } }, @{ type = "text"; text = $question })
            $text = (ConvertTo-Json @{ type = "user"; message = @{ role = "user"; content = $content } } -Depth 8 -Compress) + "`n"
            $arguments += " --input-format stream-json"
        } else { $arguments = $arguments.Replace(" -o `"$out`"", " -i `"$picture`" -o `"$out`"") }
    }
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $exe
    $info.Arguments = $arguments
    $info.WorkingDirectory = $work
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $info.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    # Without these the tools use the subscription sign-in, not a paid API key.
    foreach ($key in "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "CODEX_API_KEY") { $info.EnvironmentVariables.Remove($key) }
    # Speed: no update checks or usage reports before answering, and no long thinking over short questions.
    if ($model -eq "claude") {
        $info.EnvironmentVariables["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC"] = "1"
        if ($speed -eq "quick") { $info.EnvironmentVariables["CLAUDE_CODE_DISABLE_THINKING"] = "1"; $info.EnvironmentVariables["MAX_THINKING_TOKENS"] = "0" }
    }
    $process = [System.Diagnostics.Process]::Start($info)
    $streaming = [bool]($stream -and $model -eq "claude")
    if ($streaming) { $reply = $null; $line = $process.StandardOutput.ReadLineAsync() }
    else { $reply = $process.StandardOutput.ReadToEndAsync(); $line = $null }
    $errors = $process.StandardError.ReadToEndAsync()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $process.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $process.StandardInput.Close()
    return @{ model = $model; process = $process; reply = $reply; errors = $errors; out = $out; deadline = (Get-Date).AddMinutes(2)
        streaming = $streaming; line = $line; sent = $false; final = ""; failed = $false; picture = $(if ($model -eq "chatgpt") { $picture }); question = $question; speed = $speed; agent = $agent; pictured = [bool]$picture }
}

function Send-Piece($job, $text) {
    if (-not $job.sent) {
        $job.response.StatusCode = 200
        $job.response.ContentType = "text/plain; charset=utf-8"
        $job.response.SendChunked = $true
        $job.sent = $true
    }
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $job.response.OutputStream.Write($bytes, 0, $bytes.Length)
    $job.response.OutputStream.Flush()
}

# Passes on whatever has been written so far. Returns $true once there is nothing more to come.
function Step-Stream($job) {
    $ended = $false
    while ($job.line.IsCompleted) {
        $text = $job.line.Result
        if ($null -eq $text) { $ended = $true; break }
        $piece = $null
        if ($text.StartsWith("{")) { try { $piece = $text | ConvertFrom-Json } catch { } }
        if ($piece.type -eq "stream_event" -and $piece.event.delta.type -eq "text_delta") { Send-Piece $job $piece.event.delta.text }
        elseif ($piece.type -eq "result") { $job.final = [string]$piece.result; $job.failed = [bool]$piece.is_error }
        $job.line = $job.process.StandardOutput.ReadLineAsync()
    }
    $late = (Get-Date) -ge $job.deadline
    if (-not ($late -or ($ended -and $job.process.HasExited))) { return $false }
    if (-not $job.process.HasExited) { $job.process.Kill() }
    $bad = $late -or $job.failed -or $job.process.ExitCode -ne 0
    if ($job.sent) {
        if ($bad) { Send-Piece $job "`n`n(The answer stopped early.)" }
        $job.response.Close()
    } elseif (-not $bad -and $job.final) {
        Send $job.response 200 "text/plain" $job.final
    } else {
        $detail = if ($late) { "No answer in time." } else { ($job.final + " " + $job.errors.Result).Trim() }
        # An older version of the tool that cannot send pieces: ask again the plain way.
        if (-not $job.pictured -and $detail -match "unknown (option|argument)") {
            $again = Start-Model $job.model $job.question $job.speed $job.agent $false
            $again.response = $job.response
            [void]$asking.Add($again)
        } else {
            if ($detail.Length -gt 600) { $detail = $detail.Substring($detail.Length - 600) }
            Send $job.response 500 "text/plain" "The $($job.model) tool failed. Check you are signed in. $detail"
        }
    }
    return $true
}

# The answer from a tool that has stopped, or the reason there is none.
function Finish-Model($job) {
    if (-not $job.process.HasExited) { $job.process.Kill(); throw "No answer in time." }
    if ($job.process.ExitCode -ne 0) {
        $detail = ($job.reply.Result + " " + $job.errors.Result).Trim()
        if ($detail.Length -gt 600) { $detail = $detail.Substring($detail.Length - 600) }
        throw "The $($job.model) tool failed. Check you are signed in. $detail"
    }
    if (Test-Path $job.out) { $text = Get-Content -Raw -Encoding UTF8 $job.out; Remove-Item $job.out -ErrorAction SilentlyContinue; return $text }
    return $job.reply.Result
}

# Replies to any question whose tool has finished or run out of time.
function Send-Answers {
    # A picture of the screen is deleted as soon as the tool has finished with it.
    foreach ($job in @($asking)) { if ($job.picture -and $job.process.HasExited) { Remove-Item $job.picture -ErrorAction SilentlyContinue } }
    foreach ($job in @($asking)) {
        if ($job.streaming) {
            try { if (Step-Stream $job) { $asking.Remove($job) } }
            catch {
                # The window that asked has gone.
                Write-Host $_; $asking.Remove($job)
                if (-not $job.process.HasExited) { $job.process.Kill() }
                try { $job.response.Abort() } catch { }
            }
            continue
        }
        if (-not $job.process.HasExited -and (Get-Date) -lt $job.deadline) { continue }
        $asking.Remove($job)
        try {
            try { Send $job.response 200 "text/plain" (Finish-Model $job) }
            catch { Send $job.response 500 "text/plain" "$($_.Exception.Message)" }
        } catch { Write-Host $_ }
    }
}
$asking = New-Object System.Collections.ArrayList
. (Join-Path $PSScriptRoot "telegram.ps1")

function Send($response, $status, $type, $text) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $response.StatusCode = $status
    $response.ContentType = "$type; charset=utf-8"
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.Close()
}
while (-not ($window -and $window.HasExited)) {
    $task = $listener.GetContextAsync()
    # Look more often while an answer is on its way, so it is passed on the moment it is ready.
    while (-not $task.Wait($(if ($asking.Count) { 30 } else { 200 }))) { Send-Answers; if ($window -and $window.HasExited) { break } }
    if (-not $task.IsCompleted) { break }
    Send-Answers
    try {
        $request = $task.Result.Request
        $response = $task.Result.Response
        $path = $request.Url.AbsolutePath
        if ($request.Url.Host -ne "localhost") { Send $response 403 "text/plain" "Refused" }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/open") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                $name = (New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)).ReadToEnd()
                $address = Get-WebAddress $name
                if ($address) {
                    if ($env:STERLING_NO_WINDOW) { Send $response 200 "text/plain" $address }
                    else {
                        try { Start-Process $address -ErrorAction Stop; Send $response 200 "text/plain" "ok" }
                        catch { Send $response 500 "text/plain" "The browser would not open." }
                    }
                }
                elseif (-not $apps.ContainsKey($name)) { Send $response 400 "text/plain" "Not on the allowed list." }
                else {
                    try { Start-Process $apps[$name] -ErrorAction Stop; Send $response 200 "text/plain" "ok" }
                    catch { Send $response 500 "text/plain" "It does not seem to be installed where I looked." }
                }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and ($path -eq "/files" -or $path -eq "/upload")) {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                try {
                    $result = if ($path -eq "/upload") { Save-Upload $request } else { Invoke-Files ((Read-Body $request) | ConvertFrom-Json) }
                    Send $response 200 "application/json" (ConvertTo-Json $result -Depth 4 -Compress)
                } catch {
                    Write-Host $_
                    # My own messages are safe to show; anything from Windows is not useful to you.
                    $why = if ($_.FullyQualifiedErrorId -eq $_.Exception.Message) { $_.Exception.Message } else { "That did not work. Check drive D is there and has space." }
                    Send $response 400 "text/plain" $why
                }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/pc") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                try {
                    $order = (New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
                    $done = Invoke-Pc ([string]$order.do) ([string]$order.arg)
                    Send $response $done[0] "text/plain" $done[1]
                } catch { Write-Host $_; Send $response 500 "text/plain" "That did not work on this computer." }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and ($path -eq "/live" -or $path -eq "/video")) {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                $what = (New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)).ReadToEnd()
                if (-not $what -or $what.Length -gt 100) { Send $response 400 "text/plain" "Ask for something shorter." }
                else {
                    try {
                        $found = Find-Live $what -Video:($path -eq "/video")
                        if ($found.Count -eq 0) { Send $response 404 "text/plain" "Nothing live found." }
                        else { Send $response 200 "application/json" (ConvertTo-Json -InputObject $found -Compress) }
                    } catch { Send $response 500 "text/plain" "The live search did not work." }
                }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/browser") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                try { Send $response 200 "application/json" (ConvertTo-Json @{ ws = (New-BrowserTab) } -Compress) }
                catch { Write-Host $_; Send $response 500 "text/plain" "The browser would not start." }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/ask") {
            $model = $request.Headers["X-Model"]
            if ($request.Headers["X-Sterling"] -ne $token -or ($model -ne "claude" -and $model -ne "chatgpt")) { Send $response 403 "text/plain" "Refused" }
            else {
                $question = (New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)).ReadToEnd()
                try {
                    $picture = $null
                    if ($request.Headers["X-Screen"] -eq "1") { $picture = Get-ScreenPicture }
                    # A picture can only be sent to Claude in pieces.
                    $stream = $request.Headers["X-Stream"] -eq "1" -or [bool]$picture
                    $job = Start-Model $model $question $request.Headers["X-Speed"] $request.Headers["X-Agent"] $stream ($request.Headers["X-Web"] -eq "1") $picture
                    # Searching and long pieces of work take longer than answering.
                    if ($request.Headers["X-Web"] -eq "1" -or $request.Headers["X-Long"] -eq "1") { $job.deadline = (Get-Date).AddMinutes(5) }
                    $job.response = $response
                    $job.id = [string]$request.Headers["X-Job"]
                    [void]$asking.Add($job)
                }
                catch { Send $response 500 "text/plain" "$($_.Exception.Message)" }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/stop") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                # Only the AI programs this launcher started for that job are closed.
                $id = Read-Body $request; $stopped = 0
                foreach ($job in @($asking)) {
                    if (-not $id -or $job.id -ne $id) { continue }
                    if (-not $job.process.HasExited) { $job.process.Kill() }
                    if ($job.picture) { Remove-Item $job.picture -ErrorAction SilentlyContinue }
                    try { $job.response.Abort() } catch { }
                    $asking.Remove($job); $stopped++
                }
                Send $response 200 "text/plain" "$stopped"
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and ($path -eq "/layer" -or $path -eq "/relay" -or $path -eq "/relay/overlay")) {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            elseif ($path -eq "/layer") {
                if ((Read-Body $request) -ne "on") { Stop-Layer; Send $response 200 "text/plain" "ok" }
                else {
                    # Drive D if it was set up there, otherwise beside Sterling.
                    $exe = @("D:\Sterling-data\see-through\electron.exe", (Join-Path $layerHome "runtime\electron.exe")) | Where-Object { Test-Path $_ -ErrorAction SilentlyContinue } | Select-Object -First 1
                    if ($layer.on) { Send $response 200 "text/plain" "ok" }
                    elseif ($env:STERLING_NO_WINDOW) { $layer.on = $true; Send $response 200 "text/plain" "ok" }
                    elseif (-not $exe) { Send $response 404 "text/plain" "Not set up" }
                    else {
                        try { $layer.process = Start-Process $exe -ArgumentList "`"$layerHome`"" -PassThru -ErrorAction Stop; $layer.on = $true; Send $response 200 "text/plain" "ok" }
                        catch { Send $response 500 "text/plain" "The see-through window would not start." }
                    }
                }
            }
            elseif ($path -eq "/relay") {
                # The main window reports what to show, and collects what was asked for in the layer.
                if ($layer.on -and $layer.process -and $layer.process.HasExited) { Stop-Layer }
                $layer.state = Read-Body $request
                Send $response 200 "application/json" (ConvertTo-Json @{ on = [bool]$layer.on; orders = @($layer.orders) } -Compress)
                $layer.orders.Clear()
            }
            else {
                $order = Read-Body $request
                if (-not $layer.on) { Send $response 410 "text/plain" "Closed" }
                else {
                    # Only tuck the main window away once the layer has proved it is showing.
                    if (-not $layer.seen -and -not $env:STERLING_NO_WINDOW) {
                        $layer.seen = $true
                        try { Use-Desktop; [void][Sterling.Win]::ShowWindow((Find-Window), 6) } catch { Write-Host $_ }
                    }
                    if ($order -and $order.Length -le 2000 -and $layer.orders.Count -lt 10) { [void]$layer.orders.Add($order) }
                    Send $response 200 "application/json" $layer.state
                }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/window") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                $how = (New-Object System.IO.StreamReader($request.InputStream)).ReadToEnd()
                if ($how -notmatch "^(span|one|other|glass \d{2,3})$") { Send $response 400 "text/plain" "Refused" }
                else {
                    try { Set-SterlingWindow $how; Send $response 200 "text/plain" "ok" }
                    catch { Write-Host $_; Send $response 500 "text/plain" "$($_.Exception.Message)" }
                }
            }
        }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/login") {
            $model = $request.Headers["X-Model"]
            if ($request.Headers["X-Sterling"] -ne $token -or ($model -ne "claude" -and $model -ne "chatgpt")) { Send $response 403 "text/plain" "Refused" }
            else {
                if ($model -eq "claude") { $exe = Find-Tool "claude" "$env:USERPROFILE\.local\bin\claude.exe"; $steps = "auth", "login" }
                else { $exe = Find-Tool "codex" "$env:LOCALAPPDATA\Programs\OpenAI\Codex\bin\codex.exe"; $steps = @("login") }
                if (-not $exe) { Send $response 500 "text/plain" "That tool is not installed. Run Connect AI.cmd once." }
                else {
                    try { Start-Process $exe -ArgumentList $steps -ErrorAction Stop; Send $response 200 "text/plain" "ok" }
                    catch { Send $response 500 "text/plain" "The sign-in window would not open." }
                }
            }
        }
        elseif ($path -eq "/tracking.js" -or $path -eq "/tracking-core.js" -or $path -eq "/track-worker.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot $path.TrimStart('/'))) }
        elseif ($request.HttpMethod -eq "POST" -and $path -eq "/telegram") {
            if ($request.Headers["X-Sterling"] -ne $token) { Send $response 403 "text/plain" "Refused" }
            else {
                $result = Send-Telegram $request.Headers["X-Kind"] (Read-Body $request)
                Send $response $result[0] "text/plain" $result[1]
            }
        }
        elseif ($path -eq "/work.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "work.js")) }
        elseif ($path -eq "/telegram.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "telegram.js")) }
        elseif ($path -eq "/jobs.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "jobs.js")) }
        elseif ($path -eq "/ui.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "ui.js")) }
        elseif ($path -eq "/fonts.css") { Send $response 200 "text/css" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "fonts.css")) }
        elseif ($path -eq "/icon.png" -or $path -eq "/favicon.ico") {
            $bytes = [System.IO.File]::ReadAllBytes((Join-Path $PSScriptRoot "icon.png"))
            $response.ContentType = "image/png"
            $response.OutputStream.Write($bytes, 0, $bytes.Length); $response.Close()
        }
        elseif ($path -eq "/app.js") { Send $response 200 "text/javascript" (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "app.js")) }
        elseif ($path -eq "/overlay.html") {
            $html = (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "overlay.html")).Replace("<script>", "<script>window.TOKEN='$token';</script><script>")
            Send $response 200 "text/html" $html
        }
        elseif ($path -eq "/") {
            $html = (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "index.html")).Replace("<script>", "<script>window.TOKEN='$token';</script><script>")
            Send $response 200 "text/html" $html
        }
        else { Send $response 404 "text/plain" "Not found" }
    } catch { Write-Host $_ }
}
if ($helper) { Stop-Process -Id $helper.Id -ErrorAction SilentlyContinue }
if ($layer.process -and -not $layer.process.HasExited) { Stop-Process -Id $layer.process.Id -ErrorAction SilentlyContinue }
$listener.Stop()
foreach ($job in @($asking)) { if (-not $job.process.HasExited) { $job.process.Kill() } }
