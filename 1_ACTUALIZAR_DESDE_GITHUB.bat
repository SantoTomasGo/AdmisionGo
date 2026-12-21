@echo off
setlocal EnableExtensions
title AdmisionGo - Actualizar desde GitHub

set "ROOT=%~dp0"
set "REPO=https://github.com/SantoTomasGo/AdmisionGo.git"

where git >nul 2>&1
if errorlevel 1 (
  echo ERROR: Git no esta instalado o no esta disponible en PATH.
  echo Instala Git desde https://git-scm.com/download/win y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)

call :ensure_git
if errorlevel 1 exit /b 1

for /f "delims=" %%S in ('git -C "%ROOT%" status --porcelain') do set "DIRTY=1"
if defined DIRTY (
  echo.
  echo NO se actualizo: hay cambios locales pendientes.
  echo Ejecuta 2_SUBIR_A_GITHUB.bat para guardarlos, o revisalos antes de actualizar.
  pause
  exit /b 2
)

echo Actualizando desde GitHub...
git -C "%ROOT%" checkout main
git -C "%ROOT%" pull --ff-only origin main
if errorlevel 1 (
  echo.
  echo No se pudo actualizar automaticamente. No se borro ningun archivo.
  pause
  exit /b 1
)

echo.
echo Proyecto actualizado correctamente.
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
