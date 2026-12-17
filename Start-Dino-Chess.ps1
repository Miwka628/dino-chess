param([ValidateRange(1024,65535)][int]$Port = 4177, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'dist'
if (-not (Test-Path -LiteralPath (Join-Path $root 'index.html'))) { throw 'Build the game with pnpm build or use the complete release archive.' }
$url = "http://127.0.0.1:$Port/"
$files = @{}
Get-ChildItem -LiteralPath $root -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($root.Length + 1).Replace('\','/')
    $files['/' + $relative] = $_
}
$files['/'] = $files['/index.html']
$types = @{
    '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'
    '.css'='text/css; charset=utf-8'; '.png'='image/png'; '.webmanifest'='application/manifest+json; charset=utf-8'; '.wasm'='application/wasm'
    '.webp'='image/webp'; '.woff2'='font/woff2'; '.txt'='text/plain; charset=utf-8'
}
$listener = New-Object Net.HttpListener
$listener.Prefixes.Add($url)
try {
    $listener.Start()
} catch {
    $listener.Close()
    $check = $null
    try { $check = Invoke-WebRequest -UseBasicParsing -Uri ($url + 'sw.js') -TimeoutSec 2 } catch {}
    if ($check -and $check.Content -match 'const cacheName = "dino-') {
        if (-not $NoBrowser) { Start-Process $url }
        exit 0
    }
    throw "Could not start Dino Chess at $url. Try another port with -Port."
}
try {
    Write-Host "Dino Chess $url"
    Write-Host 'Keep this window open while you play. Press Ctrl+C to stop.'
    if (-not $NoBrowser) { Start-Process $url }
    while ($listener.IsListening) {
        $pending = $listener.GetContextAsync()
        while (-not $pending.IsCompleted) { Start-Sleep -Milliseconds 25 }
        $request = $pending.GetAwaiter().GetResult()
        $response = $request.Response
        try {
            $file = $files[$request.Request.Url.AbsolutePath]
            if ($request.Request.HttpMethod -notin @('GET','HEAD')) { $response.StatusCode = 405 }
            elseif (-not $file) { $response.StatusCode = 404 }
            else {
                $response.Headers['Cache-Control'] = 'no-cache'
                $response.ContentType = $types[$file.Extension]
                $response.ContentLength64 = $file.Length
                if ($request.Request.HttpMethod -eq 'GET') {
                    $stream = [IO.File]::OpenRead($file.FullName)
                    try { $stream.CopyTo($response.OutputStream) } finally { $stream.Dispose() }
                }
            }
        } catch [Net.HttpListenerException] {
            # The browser cancelled an in-flight request.
        } finally { $response.Close() }
    }
} finally { $listener.Close() }

