@echo off
setlocal
title Admision Santo Tomas
rem Extension Admision Santo Tomas: la instala o la actualiza (sin permisos de administrador, sin claves).
rem 1. Baja la version mas nueva publicada y reemplaza todo en Documentos\AdmisionST\extension.
rem 2. Deja en el escritorio el acceso "Actualizar Admision ST", que siempre baja este mismo instalador al dia.
rem 3. Programa en Windows la tarea "Admision ST actualizar": cada 2 horas, sin abrir ventanas, baja la version nueva.
rem    La extension detecta la version nueva en la carpeta y se activa sola.
rem 4. Registra el enlace admisionst:// para que la extension pueda pedir una actualizacion con un clic.
rem Con "/silencioso" (asi la llama la tarea) no muestra mensajes ni crea accesos.

set "SIL="
if /i "%~1"=="/silencioso" set "SIL=1"
set "BASE=%USERPROFILE%\Documents\AdmisionST"
set "TAREA=Admision ST actualizar"
set "DEST=%BASE%\extension"
set "ZIP=%TEMP%\admision-st-%RANDOM%.zip"
set "WEB=https://santotomasgo.github.io/AdmisionGo/ext"

if not defined SIL echo.
if not defined SIL echo   Admision Santo Tomas: descargando la version mas nueva...

curl.exe -fsSL "%WEB%/extension.zip?v=%RANDOM%%RANDOM%" -o "%ZIP%"
if errorlevel 1 goto error

rem Se descomprime aparte y solo si viene completa reemplaza la carpeta (si falla, la version anterior queda intacta)
set "NUEVO=%TEMP%\admision-st-nueva-%RANDOM%"
if exist "%NUEVO%" rmdir /s /q "%NUEVO%"
mkdir "%NUEVO%" 2>nul
tar -xf "%ZIP%" -C "%NUEVO%" 2>nul
if errorlevel 1 powershell -NoProfile -Command "Expand-Archive -Force -LiteralPath '%ZIP%' -DestinationPath '%NUEVO%'"
del /q "%ZIP%" 2>nul
if not exist "%NUEVO%\manifest.json" goto error
if not exist "%NUEVO%\fondo.js" goto error
if not exist "%DEST%" mkdir "%DEST%"
robocopy "%NUEVO%" "%DEST%" /MIR /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto error
rmdir /s /q "%NUEVO%" 2>nul
if not exist "%DEST%\manifest.json" goto error

rem Actualizador local: baja siempre el instalador mas nuevo y lo ejecuta (pasa "/silencioso" si viene de la tarea)
set "ACT=%BASE%\actualizar-admision.bat"
echo @echo off> "%ACT%"
echo title Admision Santo Tomas>> "%ACT%"
echo curl.exe -fsSL "%WEB%/instalar-admision.bat?v=%%RANDOM%%%%RANDOM%%" -o "%%TEMP%%\instalar-admision.bat">> "%ACT%"
echo if errorlevel 1 goto sinred>> "%ACT%"
echo call "%%TEMP%%\instalar-admision.bat" %%* ^& exit /b>> "%ACT%"
echo :sinred>> "%ACT%"
echo if /i "%%~1"=="/silencioso" exit /b 1>> "%ACT%"
echo echo.>> "%ACT%"
echo echo   No se pudo conectar. Revisa tu internet y vuelve a intentarlo.>> "%ACT%"
echo timeout /t 8 ^>nul>> "%ACT%"

if defined SIL goto fin

rem Lanzador silencioso para la tarea programada (sin abrir ninguna ventana)
set "VBS=%BASE%\admision-silencioso.vbs"
echo CreateObject("WScript.Shell").Run """%ACT%"" /silencioso", 0, False> "%VBS%"
schtasks /create /tn "%TAREA%" /tr "wscript.exe \"%VBS%\"" /sc hourly /mo 2 /f >nul 2>&1

rem Enlace admisionst:// solo para este usuario: la extension lo usa para actualizarse con un clic
reg add "HKCU\Software\Classes\admisionst" /ve /d "URL:Admision ST" /f >nul 2>&1
reg add "HKCU\Software\Classes\admisionst" /v "URL Protocol" /d "" /f >nul 2>&1
reg add "HKCU\Software\Classes\admisionst\shell\open\command" /ve /d "\"%SystemRoot%\System32\cmd.exe\" /c \"%ACT%\"" /f >nul 2>&1

rem Acceso directo en el escritorio (tambien si el escritorio esta en OneDrive)
powershell -NoProfile -Command "$e=[Environment]::GetFolderPath('Desktop');$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $e 'Actualizar Admision ST.lnk'));$s.TargetPath='%ACT%';$s.WorkingDirectory='%BASE%';$s.IconLocation='%SystemRoot%\System32\shell32.dll,238';$s.Description='Actualiza la extension Admision Santo Tomas';$s.Save()" 2>nul

set "VER="
for /f "tokens=2 delims=:, " %%V in ('findstr /c:"\"version\"" "%DEST%\manifest.json"') do set "VER=%%~V"
echo|set /p="%DEST%"|clip

echo.
echo   LISTO: Admision Santo Tomas version %VER%
echo.
echo   Desde ahora la extension se actualiza sola.
echo.
echo   SI ES LA PRIMERA VEZ (o venias del .zip):
echo     1. En Edge abre  edge://extensions  y activa "Modo de desarrollador".
echo     2. Si tenias la version anterior, quitala.
echo     3. Presiona "Cargar desempaquetada", pega con Ctrl+V y elige "Seleccionar carpeta".
echo        (la ruta de la carpeta ya esta copiada)
echo.
echo   SI YA LA TENIAS INSTALADA DESDE AQUI: no hagas nada, se activa sola.
echo.
pause
:fin
exit /b 0

:error
if defined SIL exit /b 1
echo.
echo   No se pudo descargar. Revisa tu internet y vuelve a intentarlo.
timeout /t 8 >nul
exit /b 1
