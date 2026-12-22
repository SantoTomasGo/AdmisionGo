@echo off
setlocal EnableExtensions
chcp 65001 >nul
title AdmisionGo - Vista previa (no publicada)
cd /d "%~dp0"

echo Descargando la ultima vista previa desde GitHub...
git fetch -q origin vista-previa
if errorlevel 1 (
  echo No hay vista previa todavia, o no se pudo conectar con GitHub.
  echo Se crea sola unos 3 minutos despues de subir cambios a una rama trabajo/...
  pause & exit /b 1
)
set "DEST=%TEMP%\admisiongo-vista-previa"
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%"
git archive origin/vista-previa | tar -x -f - -C "%DEST%"
if errorlevel 1 (echo No se pudo preparar la vista previa. & pause & exit /b 1)
echo.
type "%DEST%\ORIGEN.txt"
echo.
echo Abriendo http://localhost:5173/#/atender
echo Esta copia NO esta publicada: solo la ves tu. Cierra esta ventana para terminar.
start "" "http://localhost:5173/#/atender"
node scripts\servir.mjs "%DEST%" 5173
