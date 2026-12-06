# Dựng bản DVDCAD để đặt trong thư mục con của một trang web khác (vd /cad/ cạnh ứng dụng chính, cùng nguồn).
#   powershell -ExecutionPolicy Bypass -File tools\build-cad.ps1 [-Out <thư mục>] [-HomeUrl '/'] [-HomeLabel 'DVD Rebar'] [-Addins 'addins/dvdrebar.js'] [-AddinConfig '{"dvdrebar":{"url":"/?nhung=dvdcad"}}'] [-Lang vi] [-Start recent]
# Chép đúng các tệp chạy (trang, mô-đun dvd-*.js, bộ đọc DWG, thư viện vendor, add-in, bản vẽ mẫu, hướng dẫn lệnh / add-in, LICENSE) — không chép tools/ (kiểm thử),
# desktop/, tài liệu nội bộ, tệp thử. Ghi dvd-host.js (cấu hình nhúng: nút về trang chủ, add-in nạp sẵn) và SOURCE.txt (nơi lấy mã nguồn — GPL-3.0).
# Kiểm mỗi tệp ≤ 25 MiB (giới hạn của Cloudflare Pages). Tiêu đề HTTP cần cho thư mục này: tools\cad-headers.txt.
param(
    [string]$Out = (Join-Path $env:LOCALAPPDATA 'DVDRebar_work\dvdcad_cad_pub\cad'),
    [string]$HomeUrl = '/',
    [string]$HomeLabel = 'DVD Rebar',
    [string[]]$Addins = @('addins/dvdrebar.js'),
    [string]$AddinConfig = '{"dvdrebar":{"url":"/?nhung=dvdcad"}}',
    [string]$SourceUrl = 'https://github.com/dangdvd/DVDCAD',
    # G6: ngôn ngữ mặc định khi người dùng chưa chọn; cách mở app khi chưa có bản vẽ (recent = bản vẽ gần nhất / mới, new = bản vẽ mới) — trống = như bản thường
    [ValidateSet('', 'vi', 'en')][string]$Lang = '',
    [ValidateSet('', 'recent', 'new')][string]$Start = ''
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
$repo = Resolve-Path (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..')
Push-Location $repo
try {
    # tệp của repo (đã theo dõi + chưa theo dõi nhưng không bị .gitignore bỏ)
    $all = @(git -c core.quotepath=off ls-files -co --exclude-standard) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) }
    $keepTop = @('index.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon-180.png',
        'libredwg-web.js', 'libredwg-web.wasm', 'sample.dxf', 'sample.dwg', 'ADDIN-API.md', 'HUONG-DAN-LENH.md', 'LICENSE')
    $files = $all | Where-Object {
        $f = $_ -replace '\\', '/'
        if ($f -notmatch '/') { return ($keepTop -contains $f) -or ($f -match '^dvd-[\w-]+\.js$') }
        if ($f -match '^vendor/') { return $true }
        if ($f -match '^addins/[^/]+\.(js|lsp|dcl)$') { return $true }
        return $false
    }
    if (-not ($files -contains 'dvd-host.js')) { throw 'thiếu dvd-host.js trong repo' }
    if (Test-Path $Out) { Remove-Item -Recurse -Force $Out }
    New-Item -ItemType Directory -Force $Out | Out-Null
    $max = 25MB; $big = @(); $total = 0
    foreach ($f in $files) {
        $dst = Join-Path $Out $f; New-Item -ItemType Directory -Force (Split-Path -Parent $dst) | Out-Null
        Copy-Item -LiteralPath $f -Destination $dst
        $n = (Get-Item -LiteralPath $dst).Length; $total += $n; if ($n -gt $max) { $big += "$f ($n B)" }
    }
    # cấu hình nhúng (ghi đè dvd-host.js mặc định của repo)
    $esc = { param($s) ($s | ConvertTo-Json -Compress) }
    $ad = '[' + (($Addins | ForEach-Object { & $esc $_ }) -join ', ') + ']'
    $cfg = if ($AddinConfig) { $AddinConfig } else { '{}' }
    $null = $cfg | ConvertFrom-Json   # kiểm JSON
    $hostJs = "/* DVDCAD — cấu hình nhúng do tools/build-cad.ps1 ghi (xem dvd-host.js của repo) */`r`nwindow.DVD_HOST = { home: $(& $esc $HomeUrl), homeLabel: $(& $esc $HomeLabel), addins: $ad, config: $cfg$(if ($Lang) { ', lang: ' + (& $esc $Lang) })$(if ($Start) { ', start: ' + (& $esc $Start) }) };`r`n"
    [IO.File]::WriteAllText((Join-Path $Out 'dvd-host.js'), $hostJs, (New-Object Text.UTF8Encoding($false)))
    $rev = (git rev-parse HEAD).Trim(); $br = (git rev-parse --abbrev-ref HEAD).Trim(); $dirty = if (git status --porcelain) { ' (có sửa chưa commit)' } else { '' }
    $src = "DVDCAD — phần mềm tự do theo GNU GPL-3.0 (xem LICENSE).`r`nMã nguồn: $SourceUrl (nhánh $br, commit $rev$dirty).`r`nDựng lúc $(Get-Date -Format s) bằng tools/build-cad.ps1.`r`n"
    [IO.File]::WriteAllText((Join-Path $Out 'SOURCE.txt'), $src, (New-Object Text.UTF8Encoding($false)))
    "Đã dựng $($files.Count + 1) tệp, $([math]::Round($total / 1MB, 1)) MB → $Out"
    if ($big.Count) { throw "Tệp > 25 MiB: $($big -join ', ')" } else { 'Mọi tệp ≤ 25 MiB.' }
} finally { Pop-Location }
