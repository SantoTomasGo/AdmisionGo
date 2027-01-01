# Configuracion que hace el instalador oficial (23-12-2026). Sin permisos de administrador; solo este usuario.
# 1. Registro compartido entre Edge y Chrome: registra el conector local (registro-host.ps1) en ambos navegadores.
#    Se autorizan las extensiones AdmisionGo que cada navegador tenga cargadas (y la carpeta oficial, aunque aun no se cargue).
# 2. Acceso directo "AdmisionGo" en el escritorio, con el icono oficial de AdmisionGo.
# 3. Revisa desde que carpeta carga cada navegador la extension y avisa si no es la carpeta oficial (no se actualizaria).
param([string]$Destino, [string]$Base, [string]$Web, [switch]$Silencioso)
$ErrorActionPreference = 'Continue'
$NOMBRE_HOST = 'cl.admisionst.registro'
$hostDir = Join-Path $Base 'registro'
if (-not (Test-Path $hostDir)) { [void](New-Item -ItemType Directory -Path $hostDir) }

# ID que Chrome y Edge dan a una extension cargada desde una carpeta (SHA-256 de la ruta en UTF-16, letras a-p).
function Id-DeCarpeta([string]$ruta) {
  $ruta = (Resolve-Path -LiteralPath $ruta -ErrorAction SilentlyContinue).Path
  if (-not $ruta) { return $null }
  if ($ruta -match '^[a-z]:') { $ruta = $ruta.Substring(0,1).ToUpper() + $ruta.Substring(1) }
  $h = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::Unicode.GetBytes($ruta))
  $hex = ($h[0..15] | ForEach-Object { $_.ToString('x2') }) -join ''
  return -join ($hex.ToCharArray() | ForEach-Object { [char]([Convert]::ToInt32([string]$_, 16) + 97) })
}

# Extensiones AdmisionGo cargadas en cada perfil de Edge y Chrome.
$navegadores = @(
  @{ n = 'Edge';   datos = "$env:LOCALAPPDATA\Microsoft\Edge\User Data";  reg = 'HKCU:\Software\Microsoft\Edge\NativeMessagingHosts' },
  @{ n = 'Chrome'; datos = "$env:LOCALAPPDATA\Google\Chrome\User Data";   reg = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts' }
)
$ids = New-Object System.Collections.Generic.HashSet[string]
$idOficial = Id-DeCarpeta $Destino
if ($idOficial) { [void]$ids.Add($idOficial) }
$cargas = @()
foreach ($nav in $navegadores) {
  if (-not (Test-Path $nav.datos)) { continue }
  foreach ($perfil in Get-ChildItem $nav.datos -Directory -ErrorAction SilentlyContinue) {
    foreach ($arch in 'Secure Preferences', 'Preferences') {
      $f = Join-Path $perfil.FullName $arch
      if (-not (Test-Path $f)) { continue }
      try { $j = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { continue }
      $conf = $j.extensions.settings
      if (-not $conf) { continue }
      foreach ($p in $conf.PSObject.Properties) {
        $ruta = $p.Value.path
        if (-not $ruta -or -not (Test-Path (Join-Path $ruta 'manifest.json'))) { continue }
        try { $man = [IO.File]::ReadAllText((Join-Path $ruta 'manifest.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json } catch { continue }
        if ($man.name -notlike 'AdmisionGo*') { continue }
        [void]$ids.Add($p.Name)
        $cargas += [pscustomobject]@{ nav = $nav.n; perfil = $perfil.Name; ruta = $ruta; oficial = ((Resolve-Path -LiteralPath $ruta).Path -eq (Resolve-Path -LiteralPath $Destino).Path) }
      }
    }
  }
}

# Conector: lanzador .bat + manifiesto del conector, registrado para Edge y Chrome.
$bat = Join-Path $hostDir 'registro-host.bat'
Set-Content -LiteralPath $bat -Encoding ASCII -Value "@echo off`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0registro-host.ps1`""
$manifiesto = Join-Path $hostDir "$NOMBRE_HOST.json"
$origenes = @($ids | ForEach-Object { "chrome-extension://$_/" })
$obj = [ordered]@{ name = $NOMBRE_HOST; description = 'Registro compartido de AdmisionGo entre navegadores'; path = $bat; type = 'stdio'; allowed_origins = $origenes }
[IO.File]::WriteAllText($manifiesto, ($obj | ConvertTo-Json -Depth 3), (New-Object Text.UTF8Encoding($false)))
foreach ($nav in $navegadores) {
  $k = Join-Path $nav.reg $NOMBRE_HOST
  if (-not (Test-Path $k)) { [void](New-Item -Path $k -Force) }
  Set-ItemProperty -Path $k -Name '(default)' -Value $manifiesto
}

# Acceso directo "AdmisionGo" con el icono oficial (se descarga junto con el instalador).
$ico = Join-Path $Base 'admisiongo.ico'
if (Test-Path $ico) {
  $escritorio = [Environment]::GetFolderPath('Desktop')
  $url = Join-Path $escritorio 'AdmisionGo.url'
  $web = $Web -replace '/ext$', '/'
  Set-Content -LiteralPath $url -Encoding ASCII -Value "[InternetShortcut]`r`nURL=$web`r`nIconFile=$ico`r`nIconIndex=0"
}

if ($Silencioso) { exit 0 }
Write-Host ''
Write-Host '  Registro compartido entre navegadores: activado (Edge y Chrome suman sus registros; nunca se borra nada).'
Write-Host "  Archivo comun: Documentos\Santo Tomas\AdmisionGo Datos\registro-compartido.json"
if (-not $cargas) { Write-Host '  Aun no hay navegadores con la extension cargada.' }
foreach ($c in $cargas) {
  if ($c.oficial) { Write-Host "  $($c.nav) ($($c.perfil)): usa la carpeta oficial. OK, se actualiza sola." }
  else {
    Write-Host "  $($c.nav) ($($c.perfil)): usa OTRA carpeta: $($c.ruta)" -ForegroundColor Yellow
    Write-Host '     Esa copia NO se actualiza sola. Quitala y carga la carpeta oficial (ver pasos abajo).' -ForegroundColor Yellow
  }
}
