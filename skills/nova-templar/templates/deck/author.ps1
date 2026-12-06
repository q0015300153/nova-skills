# Author mode for this site (Windows, nothing to install): double-click author.cmd.
# Serves this folder on 127.0.0.1 and opens admin.html. Changes made there are written straight into this folder,
# so index.html (same folder, same files) shows them. Delete admin.html, author.cmd, author.ps1 and author.mjs before handing the site over.
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$port = if ($env:PORT) { [int]$env:PORT } else { 8765 }
$writable = @('assets/js/content/', 'assets/audio/')
$types = @{ '.html'='text/html'; '.js'='text/javascript'; '.css'='text/css'; '.json'='application/json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.webp'='image/webp'; '.mp3'='audio/mpeg'; '.m4a'='audio/mp4'; '.ogg'='audio/ogg'; '.wav'='audio/wav'; '.vtt'='text/vtt'; '.woff2'='font/woff2' }
function Inside($rel) { $p = [IO.Path]::GetFullPath((Join-Path $root $rel)); if ($p.StartsWith($root + '\')) { $p } else { $null } }
function SiteId { $m = [regex]::Match([IO.File]::ReadAllText((Join-Path $root 'assets/js/content/site.js')), "\bid:\s*'([^']+)'"); if ($m.Success) { $m.Groups[1].Value } else { '' } }
function Send($res, $code, $bytes, $type) {
  $res.StatusCode = $code; $res.ContentType = $type; $res.Headers['Cache-Control'] = 'no-store'
  $res.ContentLength64 = $bytes.Length; $res.OutputStream.Write($bytes, 0, $bytes.Length); $res.Close()
}
function Text($res, $code, $s, $type = 'text/plain') { Send $res $code ([Text.Encoding]::UTF8.GetBytes($s)) $type }

$l = New-Object Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$port/")
try { $l.Start() } catch { Write-Host "Port $port is busy. Close the other author window, or set PORT to another number."; exit 1 }
$url = "http://127.0.0.1:$port/admin.html"
Write-Host "Author mode: $url"; Write-Host "Folder: $root"; Write-Host 'Leave this window open while you edit. Close it when done.'
if (-not $env:NO_OPEN) { Start-Process $url }
while ($l.IsListening) {
  $ctx = $l.GetContext(); $req = $ctx.Request; $res = $ctx.Response
  try {
    # Only this machine, only this origin: blocks other web pages (and DNS-rebinding tricks) from writing here.
    $hostH = $req.Headers['Host']; $origin = $req.Headers['Origin']
    if ($hostH -notmatch '^(127\.0\.0\.1|localhost)(:\d+)?$') { Text $res 403 'forbidden'; continue }
    if ($origin -and $origin -ne "http://$hostH") { Text $res 403 'forbidden'; continue }
    $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
    if ($path -eq '/__site') { Text $res 200 ('{"id":"' + (SiteId) + '"}') 'application/json'; continue }
    if ($path.StartsWith('/__save/')) {
      $rel = $path.Substring(8); $abs = Inside $rel
      $ok = $abs -and (-not $rel.Contains('..')) -and ($writable | Where-Object { $rel.StartsWith($_) })
      if (-not $ok) { Text $res 403 'not a writable path'; continue }
      if ($req.HttpMethod -eq 'DELETE') { if (Test-Path -LiteralPath $abs) { Remove-Item -LiteralPath $abs -Force }; Text $res 200 'ok'; continue }
      if ($req.HttpMethod -ne 'PUT') { Text $res 405 'PUT or DELETE'; continue }
      if ($req.ContentLength64 -gt 300MB) { Text $res 413 'too large'; continue }
      New-Item -ItemType Directory -Force -Path (Split-Path $abs) | Out-Null
      $fs = [IO.File]::Create($abs); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
      Text $res 200 'ok'; continue
    }
    if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') { Text $res 405 'GET'; continue }
    $abs = Inside $(if ($path -eq '/') { 'admin.html' } else { $path.TrimStart('/') })
    if ($abs -and (Test-Path -LiteralPath $abs -PathType Container)) { $abs = Join-Path $abs 'index.html' }
    if (-not $abs -or -not (Test-Path -LiteralPath $abs -PathType Leaf)) { Text $res 404 'not found'; continue }
    $t = $types[[IO.Path]::GetExtension($abs).ToLower()]; if (-not $t) { $t = 'application/octet-stream' }
    Send $res 200 ([IO.File]::ReadAllBytes($abs)) $t
  } catch { try { Text $res 500 $_.Exception.Message } catch {} }
}
