@echo off
setlocal EnableExtensions
title AdmisionGo - Validar y subir a GitHub

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "REPO=https://github.com/SantoTomasGo/AdmisionGo.git"
set "NPM=C:\Program Files\nodejs\npm.cmd"
set "NPM_CACHE=%ROOT%\.npm-cache"
cd /d "%ROOT%"
echo Publicador AdmisionGo 2.13.46 - distribucion sin scroll y WhatsApp CRM

where git >nul 2>&1
if errorlevel 1 (
  echo ERROR: Git no esta instalado o no esta disponible en PATH.
  echo Instala Git desde https://git-scm.com/download/win y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)

call :ensure_git
if errorlevel 1 (
  echo.
  echo No se pudo preparar la conexion con GitHub. Lee el mensaje anterior.
  pause
  exit /b 1
)

echo Validacion local omitida por incompatibilidad de npm/Rolldown en este equipo.
echo GitHub Actions ejecutara las pruebas y la compilacion al recibir el push.
goto publicar

echo.
echo Ejecutando pruebas locales...
set "OMITIR_PRUEBAS=0"
if exist "%NPM%" (
  if not exist "%ROOT%node_modules\@rolldown\binding-win32-x64-msvc\*.node" (
    echo Reparando dependencias opcionales de Vite/Rolldown...
    call "%NPM%" ci --include=optional --ignore-scripts --strict-ssl=false --cache "%NPM_CACHE%"
    if errorlevel 1 (
      echo Aviso: no se pudieron reparar las dependencias nativas locales.
      set "OMITIR_PRUEBAS=1"
    )
    if not exist "%ROOT%node_modules\@rolldown\binding-win32-x64-msvc\*.node" set "OMITIR_PRUEBAS=1"
  )
  if "%OMITIR_PRUEBAS%"=="1" (
    echo Aviso: se omitira la validacion local; GitHub Actions validara y compilara el proyecto.
  ) else (
    call "%NPM%" test
    if errorlevel 1 (
      echo Las pruebas fallaron. No se subieron cambios.
      pause
      exit /b 1
    )
    call "%NPM%" run build
    if errorlevel 1 (
      echo La compilacion fallo. No se subieron cambios.
      pause
      exit /b 1
    )
  )
) else (
  echo No encontre npm en "%NPM%". Se omitieron pruebas locales.
)

:publicar
git -C "%ROOT%" checkout -B main >nul 2>&1
git -C "%ROOT%" add -A
git -C "%ROOT%" diff --cached --quiet
if not errorlevel 1 (
  echo No hay cambios nuevos para subir.
)

set "MSG=Distribuir flujo de atencion sin scroll AdmisionGo 2.13.46"
git -C "%ROOT%" diff --cached --quiet
if errorlevel 1 git -C "%ROOT%" commit -m "%MSG%"
if errorlevel 1 (
  echo No se pudo crear el commit.
  pause
  exit /b 1
)

echo Sincronizando con GitHub antes de publicar...
if exist "%ROOT%\.git\rebase-merge" (
  echo Limpiando una sincronizacion anterior que quedo detenida...
  rmdir /s /q "%ROOT%\.git\rebase-merge"
)
if exist "%ROOT%\.git\rebase-apply" (
  echo Limpiando una sincronizacion anterior que quedo detenida...
  rmdir /s /q "%ROOT%\.git\rebase-apply"
)
git -C "%ROOT%" pull --rebase origin main
if errorlevel 1 (
  echo Hay un conflicto o GitHub requiere iniciar sesion.
  echo No se hizo push. Revisa el mensaje anterior y pide ayuda si aparece un conflicto.
  pause
  exit /b 1
)

git -C "%ROOT%" push origin main
if errorlevel 1 (
  echo No se pudo subir. Git puede pedirte iniciar sesion en GitHub.
  pause
  exit /b 1
)

echo.
echo Cambios publicados correctamente en GitHub.
echo GitHub Actions compilara y publicara la aplicacion automaticamente.
pause
exit /b 0

:ensure_git
git -C "%ROOT%" rev-parse --is-inside-work-tree >nul 2>&1
if not errorlevel 1 exit /b 0

echo Esta carpeta aun no esta conectada a GitHub.
echo Preparando la conexion sin reemplazar tus archivos locales...
set "INIT=%TEMP%\AdmisionGo-git-init-%RANDOM%"
git clone --no-checkout "%REPO%" "%INIT%"
if errorlevel 1 (
  echo No se pudo descargar la informacion de GitHub.
  exit /b 1
)
robocopy "%INIT%\.git" "%ROOT%\.git" /E /NFL /NDL /NJH /NJS /NC /NS >nul
rmdir /s /q "%INIT%"
git -C "%ROOT%" reset --mixed origin/main >nul
if errorlevel 1 (
  echo No se pudo conectar la carpeta local al repositorio.
  exit /b 1
)
echo Conexion local preparada. Se conservaron los archivos existentes.
exit /b 0
