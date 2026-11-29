# Mở các tệp DXF / DWG do DVDCAD ghi bằng AutoCAD thật (accoreconsole, không giao diện): AUDIT + đọc nhóm, kiểu kích thước, XDATA, khối lồng.
#   powershell -ExecutionPolicy Bypass -File tools\e2e\acad\check.ps1 -Dir <thư mục tệp> [-Acad "C:\Program Files\Autodesk\AutoCAD 2022\accoreconsole.exe"]
# Mỗi lần chạy accoreconsole giữ khoá %TEMP%\dvdcad_acad.lock (chung với các phiên khác cùng máy); chờ nếu khoá đang có.
param([Parameter(Mandatory = $true)][string]$Dir, [string]$Acad = 'C:\Program Files\Autodesk\AutoCAD 2022\accoreconsole.exe', [string]$Filter = '*')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$lsp = (Join-Path $here 'check.lsp') -replace '\\', '/'
$out = Join-Path $Dir 'acad'; New-Item -ItemType Directory -Force $out | Out-Null
$lock = Join-Path $env:TEMP 'dvdcad_acad.lock'
function Get-Lock {
    for ($i = 0; $i -lt 1800; $i++) {
        try { $fs = [System.IO.File]::Open($lock, 'CreateNew', 'Write'); $b = [Text.Encoding]::UTF8.GetBytes("e2e DVDCAD pid=$PID $(Get-Date -Format s)"); $fs.Write($b, 0, $b.Length); $fs.Close(); return }
        catch { Start-Sleep -Seconds 2 }
    }
    throw "khoá $lock bị giữ quá lâu"
}
$rows = @()
$files = Get-ChildItem $Dir -File | Where-Object { $_.Extension -in '.dxf', '.dwg' -and $_.Name -like $Filter } | Sort-Object Name
foreach ($f in $files) {
    $res = Join-Path $out ($f.BaseName + $f.Extension.Replace('.', '_') + '.txt')
    $log = Join-Path $out ($f.BaseName + $f.Extension.Replace('.', '_') + '.log')
    $scr = Join-Path $out 'check.scr'
    # script ASCII + CRLF, không BOM; dòng trống cuối = Enter kết thúc
    [IO.File]::WriteAllText($scr, "(load `"$lsp`")`r`n_.AUDIT`r`n_Y`r`nE2ECHECK`r`n", [Text.Encoding]::ASCII)
    Remove-Item $res, $log -ErrorAction SilentlyContinue
    $env:E2E_OUT = $res
    Get-Lock
    try {
        $p = Start-Process -FilePath $Acad -ArgumentList @('/i', "`"$($f.FullName)`"", '/s', "`"$scr`"", '/l', 'en-US') -NoNewWindow -Wait -PassThru -RedirectStandardOutput $log
    } finally { Remove-Item $lock -ErrorAction SilentlyContinue }
    $raw = [IO.File]::ReadAllBytes($log); $txt = [Text.Encoding]::Unicode.GetString($raw); if ($txt -notmatch 'AUDIT|Command') { $txt = [Text.Encoding]::UTF8.GetString($raw) }
    $txt = $txt -replace "`0", ''
    $m = [regex]::Match($txt, 'Total errors found\s+(\d+)\s+fixed\s+(\d+)')
    $err = if ($m.Success) { $m.Groups[1].Value } else { '?' }
    $chk = if (Test-Path $res) { Get-Content $res -Encoding Default -Raw } else { '(không có kết quả E2ECHECK)' }
    $rows += [pscustomobject]@{ file = $f.Name; exit = $p.ExitCode; auditErrors = $err; check = $chk }
    "== $($f.Name): AUDIT lỗi $err (exit $($p.ExitCode))"
    $chk
}
$rows | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $out 'acad.json') -Encoding UTF8
