# Registro compartido de AdmisionGo (23-12-2026): conector local que la extension usa en Edge y en Chrome
# para leer y escribir UN archivo comun en Documentos\Santo Tomas\AdmisionGo Datos\registro-compartido.json.
# - Nunca borra: AdmisionGo une (suma) lo del archivo con lo del navegador y recien ahi lo escribe.
# - Escritura con control de version (rev): si otro navegador escribio antes, se rechaza y se vuelve a unir.
# - Escritura segura: archivo temporal + reemplazo, y copia diaria en la carpeta "respaldos" (nunca se borran).
# Protocolo de Chrome/Edge "native messaging": 4 bytes de largo + JSON en UTF-8 por stdin/stdout.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = [int]::MaxValue
$carpeta = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('Santo Tom' + [char]0xE1 + 's\AdmisionGo Datos')
if ($env:ADMISIONST_REGISTRO_PRUEBA) { $carpeta = $env:ADMISIONST_REGISTRO_PRUEBA } # solo para pruebas
$archivoWeb = Join-Path $carpeta 'registro-compartido.json'
# 30-12-2026: la extension sincroniza su propia informacion (cola de WhatsApp, por tipificar, bajas, envios...)
# en un segundo archivo. Solo se aceptan estos dos nombres.
$archivoExt = Join-Path $carpeta 'extension-compartido.json'
$archivo = $archivoWeb
$entrada = [Console]::OpenStandardInput()
$salida = [Console]::OpenStandardOutput()

function Leer-Mensaje {
  $largo = New-Object byte[] 4; $n = 0
  while ($n -lt 4) { $r = $entrada.Read($largo, $n, 4 - $n); if ($r -le 0) { return $null }; $n += $r }
  $l = [BitConverter]::ToInt32($largo, 0); $buf = New-Object byte[] $l; $o = 0
  while ($o -lt $l) { $r = $entrada.Read($buf, $o, $l - $o); if ($r -le 0) { break }; $o += $r }
  return $json.DeserializeObject([Text.Encoding]::UTF8.GetString($buf, 0, $o))
}
function Enviar($obj) {
  $b = [Text.Encoding]::UTF8.GetBytes($json.Serialize($obj))
  $salida.Write([BitConverter]::GetBytes([int]$b.Length), 0, 4); $salida.Write($b, 0, $b.Length); $salida.Flush()
}
function Rev {
  if (-not (Test-Path -LiteralPath $archivo)) { return '' }
  $f = Get-Item -LiteralPath $archivo
  return [string]"$($f.LastWriteTimeUtc.Ticks)-$($f.Length)"
}

while ($true) {
  $m = Leer-Mensaje
  if ($null -eq $m) { break }
  try {
    $op = [string]$m['op']
    $archivo = if ([string]$m['archivo'] -eq 'extension') { $archivoExt } else { $archivoWeb }
    $prefijo = if ($archivo -eq $archivoExt) { 'extension-' } else { 'registro-' }
    if ($op -eq 'info') {
      $largo = [long]0; if (Test-Path -LiteralPath $archivo) { $largo = [long](Get-Item -LiteralPath $archivo).Length }
      Enviar @{ ok = $true; rev = [string](Rev); archivo = [string]$archivo; largo = $largo }
    } elseif ($op -eq 'leer') {
      # Se entrega por partes: Chrome/Edge no aceptan mensajes del conector de mas de 1 MB.
      if (-not (Test-Path -LiteralPath $archivo)) { Enviar @{ ok = $true; rev = ''; parte = ''; fin = $true }; continue }
      $rev = Rev
      $texto = [IO.File]::ReadAllText($archivo, [Text.Encoding]::UTF8)
      $desde = [int]$m['desde']; $cuanto = 200000
      if ($desde -ge $texto.Length) { Enviar @{ ok = $true; rev = $rev; parte = ''; fin = $true; total = $texto.Length }; continue }
      $parte = $texto.Substring($desde, [Math]::Min($cuanto, $texto.Length - $desde))
      Enviar @{ ok = $true; rev = $rev; parte = $parte; fin = ($desde + $parte.Length -ge $texto.Length); total = $texto.Length }
    } elseif ($op -eq 'escribir') {
      $mutex = New-Object Threading.Mutex($false, ('Local\AdmisionSTRegistroCompartido' + $(if ($archivo -eq $archivoExt) { 'Ext' } else { '' })))
      [void]$mutex.WaitOne(15000)
      try {
        $actual = Rev
        if ($actual -ne [string]$m['rev']) { Enviar @{ ok = $false; conflicto = $true; rev = $actual }; continue }
        if (-not (Test-Path -LiteralPath $carpeta)) { [void](New-Item -ItemType Directory -Path $carpeta) }
        $texto = [string]$m['texto']
        if ($texto.Length -lt 20 -or -not $texto.StartsWith('{')) { Enviar @{ ok = $false; motivo = 'contenido invalido' }; continue }
        # Copia del dia antes de reemplazar (una por dia; nunca se borran).
        if (Test-Path -LiteralPath $archivo) {
          $resp = Join-Path $carpeta 'respaldos'
          if (-not (Test-Path -LiteralPath $resp)) { [void](New-Item -ItemType Directory -Path $resp) }
          $copia = Join-Path $resp ($prefijo + (Get-Date -Format 'yyyy-MM-dd') + ".json")
          if (-not (Test-Path -LiteralPath $copia)) { Copy-Item -LiteralPath $archivo -Destination $copia }
        }
        $tmp = "$archivo.tmp"
        [IO.File]::WriteAllText($tmp, $texto, (New-Object Text.UTF8Encoding($false)))
        if (Test-Path -LiteralPath $archivo) { [IO.File]::Replace($tmp, $archivo, [NullString]::Value) } else { [IO.File]::Move($tmp, $archivo) }
        Enviar @{ ok = $true; rev = (Rev) }
      } finally { $mutex.ReleaseMutex(); $mutex.Dispose() }
    } elseif ($op -eq 'actualizar') {
      # «Actualizar aplicación» en AdmisionGo (31-12-2026): corre el actualizador de Windows al tiro, oculto, sin esperar la tarea de 30 min.
      $act = Join-Path (Split-Path -Parent $PSScriptRoot) 'actualizar-admision.bat'
      if (-not (Test-Path -LiteralPath $act)) { Enviar @{ ok = $false; motivo = 'no encuentro el actualizador; vuelve a ejecutar instalar-admision.bat' }; continue }
      Start-Process -FilePath 'cmd.exe' -ArgumentList ('/c ""' + $act + '" /silencioso"') -WindowStyle Hidden
      Enviar @{ ok = $true; iniciado = $true }
    } else {
      Enviar @{ ok = $false; motivo = "operacion desconocida: $op" }
    }
  } catch {
    Enviar @{ ok = $false; motivo = $_.Exception.Message }
  }
}
