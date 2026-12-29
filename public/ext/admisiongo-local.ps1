# AdmisionGo Local: copia de AdmisionGo en este computador (http://localhost:5174), para seguir trabajando
# cuando la red bloquea santotomasgo.github.io. No necesita Git, Node ni permisos de administrador.
# 1. Baja la ultima copia compilada (rama sitio-compilado) desde GitHub; si no puede, usa la que ya tiene.
# 2. La sirve solo para este equipo (127.0.0.1) y abre el navegador. Cerrar la ventana la apaga.
# Los datos quedan en el navegador como en la web; el registro compartido de la extension los une con los de la web.
param([int]$Puerto = 5174, [switch]$SinAbrir)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue' # la barra de progreso hace muy lentas las descargas en PowerShell 5.1
$docs = [Environment]::GetFolderPath('MyDocuments')
$destino = Join-Path $docs ('Santo Tom' + [char]0xE1 + 's\AdmisionGo Local')
$url = "http://localhost:$Puerto/"
$host.UI.RawUI.WindowTitle = 'AdmisionGo Local (no cierres esta ventana mientras la uses)'

# Si ya esta corriendo (otra ventana), solo se abre el navegador.
try { $r = Invoke-WebRequest -UseBasicParsing -Uri "$url/index.html" -TimeoutSec 2; if ($r.StatusCode -eq 200) { if (-not $SinAbrir) { Start-Process "$url#/atender" }; exit 0 } } catch { }

# Solo baja (unos 170 MB, con mallas e imagenes) si hay una version nueva: compara el commit publicado.
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'
$marca = Join-Path $destino '.version-local'
$sha = ''
try { $sha = (& curl.exe -fsSL --ssl-no-revoke -H 'Accept: application/vnd.github.sha' 'https://api.github.com/repos/SantoTomasGo/AdmisionGo/commits/sitio-compilado' 2>$null | Out-String).Trim() } catch { }
$actual = if (Test-Path -LiteralPath $marca) { (Get-Content -LiteralPath $marca -Raw).Trim() } else { '' }
if ($sha -and $sha -eq $actual -and (Test-Path -LiteralPath (Join-Path $destino 'index.html'))) { Write-Host 'Ya tienes la version mas nueva.' }
else {
Write-Host 'Bajando la ultima version de AdmisionGo (puede tardar un par de minutos)...'
try {
  $zip = Join-Path $env:TEMP ("admisiongo-local-" + [guid]::NewGuid().ToString('N') + '.zip')
  $tmp = Join-Path $env:TEMP ("admisiongo-local-" + [guid]::NewGuid().ToString('N'))
  # La red corporativa a veces corta la descarga a mitad (29-12-2026): se reintenta y se revisa que el ZIP venga completo.
  $urlZip = 'https://codeload.github.com/SantoTomasGo/AdmisionGo/zip/refs/heads/sitio-compilado'
  $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
  $ok = $false
  for ($i = 1; $i -le 4 -and -not $ok; $i++) {
    Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
    # curl va por cmd: en PowerShell 5.1 su mensaje de error cortaba el reintento.
    if ($i % 2 -eq 1) { & cmd.exe /c "curl.exe -fsSL --ssl-no-revoke --retry 3 --retry-delay 3 $urlZip -o `"$zip`" 2>nul" } else { try { Invoke-WebRequest -UseBasicParsing -Uri $urlZip -OutFile $zip } catch { } }
    if ((Test-Path $zip) -and (Get-Item $zip).Length -gt 10000) { & $tar -tf $zip *> $null; $ok = ($LASTEXITCODE -eq 0) }
    if (-not $ok) { Write-Host "Descarga incompleta (intento $i de 4), reintento..."; Start-Sleep -Seconds 3 }
  }
  if (-not $ok) { throw 'la descarga llego incompleta despues de 4 intentos' }
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  & (Join-Path $env:SystemRoot "System32\tar.exe") -xf $zip -C $tmp 2>$null
  if (-not (Get-ChildItem -LiteralPath $tmp -Recurse -Filter index.html -ErrorAction SilentlyContinue)) { Expand-Archive -Force -LiteralPath $zip -DestinationPath $tmp }
  $indice = Get-ChildItem -LiteralPath $tmp -Recurse -Filter index.html | Sort-Object { $_.FullName.Length } | Select-Object -First 1
  if (-not $indice) { throw 'la copia bajada no trae index.html' }
  # Solo si la copia nueva vino completa reemplaza la anterior.
  if (Test-Path -LiteralPath $destino) { Remove-Item -LiteralPath $destino -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $destino | Out-Null
  Copy-Item -Path (Join-Path $indice.DirectoryName '*') -Destination $destino -Recurse -Force
  Remove-Item -LiteralPath $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
  if ($sha) { Set-Content -LiteralPath $marca -Value $sha -Encoding ASCII }
  Write-Host 'Version nueva lista.'
} catch {
  Write-Host "No pude bajar la version nueva ($($_.Exception.Message)); uso la que ya tengo."
}
}
if (-not (Test-Path -LiteralPath (Join-Path $destino 'index.html'))) { Write-Host 'No hay copia local todavia. Conectate a otra red y vuelve a abrir AdmisionGo Local.'; Start-Sleep 10; exit 1 }

$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript'; '.mjs' = 'text/javascript'; '.css' = 'text/css'; '.json' = 'application/json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.pdf' = 'application/pdf'; '.woff2' = 'font/woff2'; '.woff' = 'font/woff'; '.ico' = 'image/x-icon'; '.zip' = 'application/zip'; '.txt' = 'text/plain; charset=utf-8'; '.webmanifest' = 'application/manifest+json' }
$raiz = (Resolve-Path -LiteralPath $destino).Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() } catch { Write-Host "No pude abrir el puerto $Puerto ($($_.Exception.Message))."; Start-Sleep 10; exit 1 }
Write-Host "AdmisionGo Local abierto en $url  (no cierres esta ventana mientras la uses)"
if (-not $SinAbrir) { Start-Process "$url#/atender" }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/').Replace('/', '\')
    $ruta = [IO.Path]::GetFullPath((Join-Path $raiz $rel))
    if (-not $ruta.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase)) { $ctx.Response.StatusCode = 403 }
    else {
      if (Test-Path -LiteralPath $ruta -PathType Container) { $ruta = Join-Path $ruta 'index.html' }
      if (Test-Path -LiteralPath $ruta -PathType Leaf) {
        $bytes = [IO.File]::ReadAllBytes($ruta)
        $ext = [IO.Path]::GetExtension($ruta).ToLower()
        $ctx.Response.ContentType = $(if ($tipos.ContainsKey($ext)) { $tipos[$ext] } else { 'application/octet-stream' })
        $ctx.Response.Headers.Add('Cache-Control', 'no-store')
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $ctx.Response.StatusCode = 404 }
    }
  } catch { try { $ctx.Response.StatusCode = 500 } catch { } }
  try { $ctx.Response.Close() } catch { }
}
