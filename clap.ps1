# Sterling: two claps open him. A small listener that runs while you are signed in to Windows.
# The sound is measured here and thrown away at once: nothing is recorded, saved or sent.
param([switch]$Show)

$code = @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace Sterling {
    // A clap is sudden, hissy and over almost at once. Talking and music carry on; a knock is dull.
    public class ClapDetector {
        public double Least = 0.12;
        public double Level;
        public int Claps;
        double floor = 0.01, before = 0, peak = 0, tail = 0;
        int age = -1;
        long blocks = 0, onset = 0, last = -1000, quietUntil = 0;

        // Feed it 10 milliseconds of sound. True means two claps.
        public bool Feed(short[] s) {
            blocks++;
            double sum = 0; int crossings = 0;
            for (int i = 0; i < s.Length; i++) {
                double v = s[i] / 32768.0; sum += v * v;
                if (i > 0 && (s[i] >= 0) != (s[i - 1] >= 0)) crossings++;
            }
            double rms = Math.Sqrt(sum / s.Length), hiss = (double)crossings / s.Length;
            Level = rms;
            bool two = false;
            if (age < 0) {
                if (blocks >= quietUntil && rms > Least && rms > floor * 6 && before < rms * 0.5 && hiss > 0.12) {
                    age = 0; peak = rms; tail = 0; onset = blocks;
                } else floor = Math.Max(0.002, floor * 0.98 + Math.Min(rms, 0.2) * 0.02);
            } else {
                age++;
                if (rms > peak) peak = rms;
                if (age >= 10) tail += rms;
                if (age == 12) {
                    if (tail / 3 < peak * 0.3) {
                        Claps++;
                        long gap = onset - last;
                        if (gap >= 15 && gap <= 70) { two = true; last = -1000; quietUntil = blocks + 500; }
                        else last = onset;
                    } else last = -1000;
                    age = -1;
                }
            }
            before = rms;
            return two;
        }
    }

    public static class Front {
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    }

    // The microphone, read with the sound functions built into Windows.
    public class Mic : IDisposable {
        [StructLayout(LayoutKind.Sequential)]
        struct Format { public ushort Tag, Channels; public uint Rate, Bytes; public ushort Align, Bits, Extra; }
        [StructLayout(LayoutKind.Sequential)]
        struct Header { public IntPtr Data; public uint Length, Recorded; public IntPtr User; public uint Flags, Loops; public IntPtr Next, Reserved; }

        [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr h, uint device, ref Format f, IntPtr callback, IntPtr instance, uint flags);
        [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr h, IntPtr header, int size);
        [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr h, IntPtr header, int size);
        [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr h, IntPtr header, int size);
        [DllImport("winmm.dll")] static extern int waveInStart(IntPtr h);
        [DllImport("winmm.dll")] static extern int waveInReset(IntPtr h);
        [DllImport("winmm.dll")] static extern int waveInClose(IntPtr h);

        const int Count = 16, Samples = 160;
        IntPtr handle;
        IntPtr[] headers = new IntPtr[Count], data = new IntPtr[Count];
        int next = 0;
        int size = Marshal.SizeOf(typeof(Header));

        public bool Open() {
            Format f = new Format();
            f.Tag = 1; f.Channels = 1; f.Rate = 16000; f.Bits = 16; f.Align = 2; f.Bytes = 32000;
            if (waveInOpen(out handle, 0xFFFFFFFF, ref f, IntPtr.Zero, IntPtr.Zero, 0) != 0) return false;
            for (int i = 0; i < Count; i++) {
                data[i] = Marshal.AllocHGlobal(Samples * 2);
                headers[i] = Marshal.AllocHGlobal(size);
                Header h = new Header(); h.Data = data[i]; h.Length = Samples * 2;
                Marshal.StructureToPtr(h, headers[i], false);
                if (waveInPrepareHeader(handle, headers[i], size) != 0) return false;
                if (waveInAddBuffer(handle, headers[i], size) != 0) return false;
            }
            return waveInStart(handle) == 0;
        }

        // The next 10 milliseconds, or null if they have not arrived yet.
        public short[] Read() {
            Header h = (Header)Marshal.PtrToStructure(headers[next], typeof(Header));
            if ((h.Flags & 1) == 0) return null;
            short[] s = new short[h.Recorded / 2];
            if (s.Length > 0) Marshal.Copy(h.Data, s, 0, s.Length);
            if (waveInAddBuffer(handle, headers[next], size) != 0) throw new Exception("The microphone stopped.");
            next = (next + 1) % Count;
            return s;
        }

        public void Dispose() {
            if (handle == IntPtr.Zero) return;
            waveInReset(handle);
            for (int i = 0; i < Count; i++) {
                if (headers[i] == IntPtr.Zero) continue;
                waveInUnprepareHeader(handle, headers[i], size);
                Marshal.FreeHGlobal(headers[i]); Marshal.FreeHGlobal(data[i]);
                headers[i] = IntPtr.Zero;
            }
            waveInClose(handle); handle = IntPtr.Zero;
        }
    }
}
"@
Add-Type -TypeDefinition $code
if ($env:STERLING_CLAP_TEST) { return }

$levels = @{ low = 0.2; normal = 0.12; high = 0.06 }
$setting = Join-Path $PSScriptRoot "clap-setting.txt"
function Get-Setting {
    $s = if (Test-Path $setting) { "$(Get-Content $setting -TotalCount 1)".Trim() } else { "normal" }
    if ($levels.ContainsKey($s)) { return $s } else { return "normal" }
}

function Open-Sterling {
    $window = Get-Process msedge -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match "^Sterling OS" } | Select-Object -First 1
    if ($window) { if ([Sterling.Front]::IsIconic($window.MainWindowHandle)) { [void][Sterling.Front]::ShowWindow($window.MainWindowHandle, 9) }; [void](New-Object -ComObject WScript.Shell).AppActivate($window.Id); return }
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot 'sterling.ps1')`""
}

# Only one listener at a time. The test screen may run beside it.
$first = $true
$mutex = New-Object System.Threading.Mutex($true, "SterlingClap", [ref]$first)
if (-not $first -and -not $Show) { exit }

$detector = New-Object Sterling.ClapDetector
$level = Get-Setting
$detector.Least = $levels[$level]
if ($Show) {
    Write-Host "Clap twice. Sterling will not open from this screen."
    Write-Host "Press 1 (less sensitive), 2 (normal) or 3 (more sensitive). Close the window when done."
    Write-Host "Sensitivity: $level"
}
while ($true) {
    $mic = New-Object Sterling.Mic
    try {
        if (-not $mic.Open()) { throw "no microphone" }
        $claps = $detector.Claps
        while ($true) {
            $block = $mic.Read()
            if ($null -eq $block) {
                Start-Sleep -Milliseconds 15
                if ($Show -and [Console]::KeyAvailable) {
                    $pick = @{ "1" = "low"; "2" = "normal"; "3" = "high" }["$([Console]::ReadKey($true).KeyChar)"]
                    if ($pick) { Set-Content $setting $pick; $detector.Least = $levels[$pick]; Write-Host "Sensitivity: $pick" }
                }
                continue
            }
            $two = $detector.Feed($block)
            if ($Show -and $detector.Claps -ne $claps) { $claps = $detector.Claps; Write-Host "Clap heard." }
            if ($two) { if ($Show) { Write-Host "Two claps. That would open Sterling." } else { Open-Sterling } }
        }
    } catch {
        # A headset unplugged or the PC waking from sleep: try again shortly.
        if ($Show) { Write-Host "I cannot hear the microphone. Check Windows Settings, Privacy, Microphone, and allow desktop apps." }
        Start-Sleep -Seconds 10
    } finally { $mic.Dispose() }
}
