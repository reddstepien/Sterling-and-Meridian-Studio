# Sterling: Telegram messages (your own bot) and calls (CallMeBot). Loaded by sterling.ps1.
# Settings are read from .env in this folder. Only your own account is ever contacted.
$telegramState = Join-Path $PSScriptRoot "telegram-state.json"
$telegramLimits = @{ message = 5; call = 2 }

function Read-Env {
    $values = @{}
    $file = Join-Path $PSScriptRoot ".env"
    if (Test-Path $file) {
        foreach ($line in Get-Content $file) {
            if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$') { $values[$Matches[1]] = $Matches[2].Trim('"') }
        }
    }
    return $values
}
function Read-TelegramState {
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $state = @{ date = $today; message = 0; call = 0; chat = ""; user = "" }
    if (Test-Path $telegramState) {
        try {
            $saved = Get-Content -Raw $telegramState | ConvertFrom-Json
            $state.chat = [string]$saved.chat
            $state.user = [string]$saved.user
            if ($saved.date -eq $today) { $state.message = [int]$saved.message; $state.call = [int]$saved.call }
        } catch { }
    }
    return $state
}
function Find-Chat($token, $user) {
    $updates = Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/getUpdates" -TimeoutSec 8
    foreach ($u in @($updates.result)) {
        if ($u.message -and $u.message.chat.type -eq "private" -and $u.message.from.username -eq $user) { return [string]$u.message.chat.id }
    }
    return ""
}
# Returns a status code and a sentence for Sterling to say.
function Send-Telegram($kind, $text) {
    if ($kind -ne "message" -and $kind -ne "call") { return @(400, "I do not know how to send that.") }
    $text = ([string]$text).Trim()
    if (-not $text) { return @(400, "There is nothing to send.") }
    $hour = (Get-Date).Hour
    if ($hour -ge 22 -or $hour -lt 8) { return @(429, "It is quiet hours, sir. Nothing goes out between ten at night and eight in the morning.") }
    $settings = Read-Env
    $user = ([string]$settings["TELEGRAM_USERNAME"]).TrimStart("@")
    if (-not $user) { return @(400, "Your Telegram username is missing from the settings file.") }
    $state = Read-TelegramState
    if ($state[$kind] -ge $telegramLimits[$kind]) { return @(429, "Today's $kind limit is used up, sir.") }
    # A changed username means the remembered chat is no longer trusted.
    if ($state.user -ne $user) { $state.chat = ""; $state.user = $user }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    # Errors are not passed on, because they can contain the bot token.
    try {
        if ($kind -eq "message") {
            $token = [string]$settings["TELEGRAM_BOT_TOKEN"]
            if (-not $token) { return @(400, "The bot token is missing. Run Set up Telegram.") }
            if (-not $state.chat) { $state.chat = Find-Chat $token $user }
            if (-not $state.chat) { return @(400, "I cannot find your chat. Open your bot in Telegram, press Start, send it hello, and try again.") }
            if ($text.Length -gt 1000) { $text = $text.Substring(0, 1000) }
            $body = [System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json @{ chat_id = $state.chat; text = $text } -Compress))
            $null = Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$token/sendMessage" -ContentType "application/json; charset=utf-8" -Body $body -TimeoutSec 8
            $said = "Message sent, sir."
        } else {
            if ($text.Length -gt 256) { $text = $text.Substring(0, 256) }
            $url = "https://api.callmebot.com/start.php?user=" + [uri]::EscapeDataString("@$user") + "&text=" + [uri]::EscapeDataString($text) + "&lang=en-GB-Standard-B&rpt=2&cc=yes"
            # Not waited for, so Sterling stays responsive while the phone rings.
            $script:telegramCall = (New-Object System.Net.WebClient).DownloadStringTaskAsync($url)
            $said = "I have asked for the call, sir."
        }
    } catch {
        $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch { }
        if ($code -eq 401 -or $code -eq 404) { return @(500, "Telegram says the bot token is wrong. Copy it again from BotFather.") }
        if ($code -eq 0) { return @(500, "I could not reach Telegram. Check your internet connection.") }
        return @(500, "Telegram did not accept that. Press Start in your bot, send it hello, and try again.")
    }
    $state[$kind] = $state[$kind] + 1
    ConvertTo-Json $state -Compress | Set-Content $telegramState
    return @(200, $said)
}
