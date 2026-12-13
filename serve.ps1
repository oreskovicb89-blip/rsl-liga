param([int]$Port = 8888)

$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Any, $Port)
$listener.Start()

$wifi = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -eq "Wi-Fi" -and $_.IPAddress -notlike "169.254.*" } |
  Select-Object -First 1 -ExpandProperty IPAddress
if (-not $wifi) {
  $wifi = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
    Select-Object -First 1 -ExpandProperty IPAddress
}
Write-Host "RSL na racunalu: http://localhost:$Port/"
if ($wifi) { Write-Host "RSL na mobitelu (isti Wi-Fi): http://${wifi}:$Port/" }

$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".css" = "text/css; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".jpeg" = "image/jpeg"
  ".jpg" = "image/jpeg"
  ".png" = "image/png"
  ".webp" = "image/webp"
  ".svg" = "image/svg+xml"
  ".pdf" = "application/pdf"
  ".doc" = "application/msword"
  ".docx" = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ".xls" = "application/vnd.ms-excel"
  ".xlsx" = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
}

try {
  while ($listener.Server.IsBound) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 5000
      $client.SendTimeout = 5000
      $stream = $client.GetStream()
      $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }
      while (-not [string]::IsNullOrEmpty($reader.ReadLine())) {}
      $parts = $requestLine.Split(' ')
      $method = $parts[0].ToUpperInvariant()
      $target = $parts[1]
      $uri = [Uri]::new("http://localhost$target")
      $relative = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($relative)) { $relative = "index.html" }
      $path = [IO.Path]::GetFullPath((Join-Path $root $relative))
      $status = "200 OK"
      $contentType = "text/plain; charset=utf-8"
      $bytes = [Text.Encoding]::UTF8.GetBytes("RSL - datoteka nije pronadjena.")

      if ($method -notin @("GET", "HEAD")) {
        $status = "405 Method Not Allowed"
      } elseif ($uri.AbsolutePath -eq "/wifi-info.json") {
        $contentType = "application/json; charset=utf-8"
        $bytes = [Text.Encoding]::UTF8.GetBytes("{`"url`":`"http://${wifi}:$Port/`"}")
      } elseif (-not $path.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $path -PathType Leaf)) {
        $status = "404 Not Found"
      } else {
        $extension = [IO.Path]::GetExtension($path).ToLowerInvariant()
        $contentType = $mime[$extension]
        if (-not $contentType) { $contentType = "application/octet-stream" }
        $bytes = [IO.File]::ReadAllBytes($path)
      }

      $headers = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache, no-store, must-revalidate`r`nPragma: no-cache`r`nExpires: 0`r`nConnection: close`r`n`r`n"
      $headerBytes = [Text.Encoding]::ASCII.GetBytes($headers)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      if ($method -eq "GET") { $stream.Write($bytes, 0, $bytes.Length) }
      $stream.Flush()
    } catch {
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
