@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title AdmisionGo - Publicar para todos
cd /d "%~dp0"

set "WEB_URL=https://santotomasgo.github.io/AdmisionGo/"
set "TMPV=%TEMP%\admisiongo-version.json"

echo ============================================================
echo   PUBLICAR ADMISIONGO
echo   Lo que publiques aqui les llega a TODOS los ejecutivos.
echo ============================================================
echo.

where git >nul 2>&1 || (echo ERROR: falta Git. & pause & exit /b 1)
where node >nul 2>&1 || (echo ERROR: falta Node.js. & pause & exit /b 1)

for /f "delims=" %%B in ('git branch --show-current') do set "RAMA=%%B"
if "%RAMA%"=="" (echo ERROR: no estas en ninguna rama. & pause & exit /b 1)

echo Descargando el estado de GitHub...
git fetch origin
if errorlevel 1 (echo No se pudo conectar con GitHub. No se cambio nada. & pause & exit /b 1)

:versiones
for /f "usebackq delims=" %%V in (`node -p "require('./package.json').version"`) do set "WEB=%%V"
for /f "usebackq delims=" %%V in (`node -p "require('./extension/manifest.json').version"`) do set "EXT=%%V"
call :publicada "%WEB_URL%version-web.json" WEB_PUB
call :publicada "%WEB_URL%ext/version.json" EXT_PUB

echo.
echo Rama de trabajo:        %RAMA%
echo Web       local: %WEB%    publicada: %WEB_PUB%
echo Extension local: %EXT%    publicada: %EXT_PUB%
echo.

rem ---- 1. Cambios sin guardar ----
set "SUCIO="
for /f "delims=" %%S in ('git status --porcelain') do set "SUCIO=1"
if defined SUCIO (
  echo Hay cambios sin guardar:
  git status --short
  echo.
  choice /C SN /M "Guardarlos en un commit antes de publicar"
  if errorlevel 2 (echo No se publico nada. & pause & exit /b 1)
  set "MSG="
  set /p "MSG=Describe el cambio en pocas palabras: "
  if "!MSG!"=="" set "MSG=Cambios en AdmisionGo"
  git add -A
  git commit -q -m "!MSG!"
  if errorlevel 1 (echo No se pudo guardar el commit. & pause & exit /b 1)
)

rem ---- 2. Traer lo que haya en main para no pisar a nadie ----
git merge --no-edit -q origin/main
if errorlevel 1 (
  git merge --abort >nul 2>&1
  echo Hay un conflicto con lo publicado en main. No se publico nada.
  echo Pidele ayuda a Claude con este mensaje.
  pause & exit /b 1
)

rem ---- 3. Versiones: si no suben, los ejecutivos no ven el cambio ----
git diff --quiet origin/main -- extension
if errorlevel 1 (
  if "%EXT%"=="%EXT_PUB%" (
    echo La extension cambio pero sigue en %EXT%: los ejecutivos NO recibirian la actualizacion.
    choice /C SN /M "Subir la version de la extension"
    if not errorlevel 2 node scripts\subir-version.mjs ext
  )
)
git diff --quiet origin/main -- src public data index.html package.json
if errorlevel 1 (
  if "%WEB%"=="%WEB_PUB%" (
    echo La web cambio pero sigue en %WEB%.
    choice /C SN /M "Subir la version de la web"
    if not errorlevel 2 node scripts\subir-version.mjs web
  )
)
git diff --quiet
if errorlevel 1 (
  git add package.json package-lock.json extension\manifest.json public\ext\version.json
  git commit -q -m "Subir version para publicar"
  for /f "usebackq delims=" %%V in (`node -p "require('./package.json').version"`) do set "WEB=%%V"
  for /f "usebackq delims=" %%V in (`node -p "require('./extension/manifest.json').version"`) do set "EXT=%%V"
)

rem ---- 4. Resumen y confirmacion ----
echo.
echo Se publicara esto (web %WEB%, extension %EXT%):
git log --oneline origin/main..HEAD
for /f %%N in ('git rev-list --count origin/main..HEAD') do set "N=%%N"
if "%N%"=="0" (echo   ^(nada nuevo: main ya tiene todo^) & pause & exit /b 0)
echo.
echo GitHub corre las pruebas y compila. Si algo falla, NO se publica.
set "OK="
set /p "OK=Escribe PUBLICAR para confirmar (otra cosa cancela): "
if /I not "%OK%"=="PUBLICAR" (echo Cancelado. No se publico nada. & pause & exit /b 0)

rem ---- 5. Subir: respaldo de la rama y luego main ----
if /I not "%RAMA%"=="main" git push -q -u origin "%RAMA%"
git push origin HEAD:main
if errorlevel 1 (
  echo No se pudo subir a main. Si pidio iniciar sesion, hazlo y vuelve a ejecutar este archivo.
  pause & exit /b 1
)

rem ---- 6. Esperar a que Pages termine ----
echo.
echo Subido. Esperando que GitHub publique la web %WEB% (puede tardar 2 a 5 minutos)...
for /L %%i in (1,1,30) do (
  call :publicada "%WEB_URL%version-web.json" WEB_PUB
  if "!WEB_PUB!"=="%WEB%" goto listo
  timeout /t 20 /nobreak >nul
  <nul set /p "=."
)
echo.
echo Todavia no aparece la %WEB%. Revisa si fallo algo aqui:
echo https://github.com/SantoTomasGo/AdmisionGo/actions
start "" "https://github.com/SantoTomasGo/AdmisionGo/actions"
pause & exit /b 1

:listo
call :publicada "%WEB_URL%ext/version.json" EXT_PUB
echo.
echo LISTO. Publicado: web %WEB_PUB%, extension %EXT_PUB%.
echo Los ejecutivos ven el aviso "llega la %EXT_PUB%" y su extension se actualiza sola en 30 minutos o menos.
start "" "%WEB_URL%#/atender"
pause
exit /b 0

rem ---- Lee la version publicada de una direccion ----
:publicada
set "%~2=?"
curl -s --ssl-no-revoke -m 15 -o "%TMPV%" "%~1?v=%RANDOM%" 2>nul
if exist "%TMPV%" for /f "usebackq delims=" %%V in (`node -e "try{console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version||'?')}catch(e){console.log('?')}" "%TMPV%"`) do set "%~2=%%V"
del "%TMPV%" >nul 2>&1
exit /b 0
