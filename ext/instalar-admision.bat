@echo off
setlocal
title Admision Santo Tomas
rem Extension Admision Santo Tomas: la instala o la actualiza (sin permisos de administrador, sin claves).
rem 1. Baja la version mas nueva publicada y reemplaza todo en Documentos\Santo Tomas (con tilde)\Extension Admision.
rem    Los programas de actualizacion quedan aparte, en AppData\Local\AdmisionST (ruta sin tildes).
rem 2. Deja en el escritorio el acceso "Actualizar Admision ST", que siempre baja este mismo instalador al dia.
rem 3. Programa en Windows la tarea "Admision ST actualizar": cada 30 minutos, sin abrir ventanas, baja la version nueva.
rem    La extension detecta la version nueva en la carpeta y se activa sola.
rem 4. Registra el enlace admisionst:// para que la extension pueda pedir una actualizacion con un clic.
rem Con "/silencioso" (asi la llama la tarea) no muestra mensajes ni crea accesos.

set "SIL="
if /i "%~1"=="/silencioso" set "SIL=1"
set "BASE=%LOCALAPPDATA%\AdmisionST"
set "TAREA=Admision ST actualizar"
rem Carpeta de la extension: Documentos\Santo Tomas\Extension Admision (con tilde; respeta Documentos en OneDrive).
rem Se calcula con PowerShell para no escribir la tilde en este archivo.
set "DEST="
for /f "delims=" %%D in ('powershell -NoProfile -Command "[Environment]::GetFolderPath('MyDocuments') + '\Santo Tom' + [char]0xE1 + 's\Extension Admision'"') do set "DEST=%%D"
if not defined DEST goto error
if not exist "%BASE%" mkdir "%BASE%"
set "ZIP=%TEMP%\admision-st-%RANDOM%.zip"
rem Origen de las descargas (23-12-2026): algunas redes corporativas bloquean las descargas desde
rem santotomasgo.github.io (entregan una pagina de inicio de sesion y el archivo queda vacio).
rem Se usa primero la copia publicada en GitHub (raw.githubusercontent.com) y github.io queda de respaldo.
set "WEB=https://raw.githubusercontent.com/SantoTomasGo/AdmisionGo/sitio-compilado/ext"
set "WEB2=https://santotomasgo.github.io/AdmisionGo/ext"

if not defined SIL echo.
if not defined SIL echo   Admision Santo Tomas: descargando la version mas nueva...

rem Redes corporativas: curl no siempre puede consultar la revocacion del certificado (CRYPT_E_NO_REVOCATION_CHECK).
rem --ssl-no-revoke solo omite esa consulta (el certificado se sigue validando). Si curl falla, se usa PowerShell.
curl.exe -fsSL --ssl-no-revoke "%WEB%/extension.zip?v=%RANDOM%%RANDOM%" -o "%ZIP%"
if errorlevel 1 del /q "%ZIP%" 2>nul
if not exist "%ZIP%" curl.exe -fsSL --ssl-no-revoke "%WEB2%/extension.zip?v=%RANDOM%%RANDOM%" -o "%ZIP%"
if errorlevel 1 del /q "%ZIP%" 2>nul
if not exist "%ZIP%" powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing -Uri '%WEB%/extension.zip?v=%RANDOM%' -OutFile '%ZIP%'" >nul 2>&1
if not exist "%ZIP%" goto error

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
robocopy "%NUEVO%" "%DEST%" /MIR /XF actualizador.json /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto error
rmdir /s /q "%NUEVO%" 2>nul
if not exist "%DEST%\manifest.json" goto error
rem Marca para la extension: esta carpeta la mantiene al dia el actualizador de Windows
>"%DEST%\actualizador.json" echo {"gestionada":true}

rem Actualizador local: baja siempre el instalador mas nuevo y lo ejecuta (pasa "/silencioso" si viene de la tarea)
rem La redireccion va AL PRINCIPIO (>>"%ACT%" echo ...): al final, "1>>" o "2>>" se leen como redireccion y se pierde el texto.
set "ACT=%BASE%\actualizar-admision.bat"
rem Se escribe completo en un archivo aparte y recien ahi reemplaza al actual (29-12-2026: si dos actualizaciones
rem corrian a la vez, el actualizador quedaba con una sola linea y dejaba de actualizar).
set "ACTF=%ACT%"
set "ACT=%BASE%\actualizar-admision.nuevo"
>"%ACT%" echo @echo off
>>"%ACT%" echo title Admision Santo Tomas
>>"%ACT%" echo del /q "%%TEMP%%\instalar-admision.bat" 2^>nul
>>"%ACT%" echo curl.exe -fsSL --ssl-no-revoke "%WEB%/instalar-admision.bat?v=%%RANDOM%%%%RANDOM%%" -o "%%TEMP%%\instalar-admision.bat"
>>"%ACT%" echo if errorlevel 1 curl.exe -fsSL --ssl-no-revoke "%WEB2%/instalar-admision.bat?v=%%RANDOM%%" -o "%%TEMP%%\instalar-admision.bat"
>>"%ACT%" echo if errorlevel 1 powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri '%WEB%/instalar-admision.bat' -OutFile '%%TEMP%%\instalar-admision.bat'" ^>nul 2^>^&1
>>"%ACT%" echo if not exist "%%TEMP%%\instalar-admision.bat" goto sinred
>>"%ACT%" echo call "%%TEMP%%\instalar-admision.bat" %%* ^& exit /b
>>"%ACT%" echo :sinred
>>"%ACT%" echo if /i "%%~1"=="/silencioso" exit /b 1
>>"%ACT%" echo echo.
>>"%ACT%" echo echo   No se pudo descargar desde GitHub. Vuelve a intentarlo en unos minutos.
>>"%ACT%" echo timeout /t 8 ^>nul
for %%Z in ("%ACT%") do if %%~zZ GTR 300 move /y "%ACT%" "%ACTF%" >nul
set "ACT=%ACTF%"

rem Registro compartido entre Edge y Chrome + acceso directo AdmisionGo con su icono oficial (23-12-2026).
rem Se repite en cada actualizacion: asi autoriza tambien los navegadores donde se cargue la extension despues.
if not exist "%BASE%\registro" mkdir "%BASE%\registro"
curl.exe -fsSL --ssl-no-revoke "%WEB%/registro-host.ps1?v=%RANDOM%" -o "%BASE%\registro\registro-host.ps1"
if errorlevel 1 curl.exe -fsSL --ssl-no-revoke "%WEB2%/registro-host.ps1?v=%RANDOM%" -o "%BASE%\registro\registro-host.ps1"
curl.exe -fsSL --ssl-no-revoke "%WEB%/configurar-admision.ps1?v=%RANDOM%" -o "%BASE%\configurar-admision.ps1"
if errorlevel 1 curl.exe -fsSL --ssl-no-revoke "%WEB2%/configurar-admision.ps1?v=%RANDOM%" -o "%BASE%\configurar-admision.ps1"
curl.exe -fsSL --ssl-no-revoke "%WEB%/admisiongo.ico?v=%RANDOM%" -o "%BASE%\admisiongo.ico"
if errorlevel 1 curl.exe -fsSL --ssl-no-revoke "%WEB2%/admisiongo.ico?v=%RANDOM%" -o "%BASE%\admisiongo.ico"
if not exist "%BASE%\configurar-admision.ps1" powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri '%WEB%/configurar-admision.ps1' -OutFile '%BASE%\configurar-admision.ps1'; Invoke-WebRequest -UseBasicParsing -Uri '%WEB%/registro-host.ps1' -OutFile '%BASE%\registro\registro-host.ps1'; Invoke-WebRequest -UseBasicParsing -Uri '%WEB%/admisiongo.ico' -OutFile '%BASE%\admisiongo.ico'" >nul 2>&1
rem AdmisionGo Local (23-12-2026): copia de la plataforma en este PC (http://localhost:5174) para seguir trabajando
rem cuando la red bloquea github.io. Sin Git ni Node: PowerShell la baja (solo si hay version nueva) y la sirve.
curl.exe -fsSL --ssl-no-revoke "%WEB%/admisiongo-local.ps1?v=%RANDOM%" -o "%BASE%\admisiongo-local.ps1"
if errorlevel 1 curl.exe -fsSL --ssl-no-revoke "%WEB2%/admisiongo-local.ps1?v=%RANDOM%" -o "%BASE%\admisiongo-local.ps1"
rem Acceso directo "AdmisionGo Local" (si falta, tambien en la actualizacion silenciosa): abre la copia local (minimizada; cerrarla la apaga)
if exist "%BASE%\admisiongo-local.ps1" powershell -NoProfile -Command "$e=[Environment]::GetFolderPath('Desktop');if(Test-Path (Join-Path $e 'AdmisionGo Local.lnk')){exit};$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $e 'AdmisionGo Local.lnk'));$s.TargetPath='powershell.exe';$s.Arguments='-NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File \"%BASE%\admisiongo-local.ps1\"';$s.WorkingDirectory='%BASE%';$s.WindowStyle=7;$s.IconLocation='%BASE%\admisiongo.ico';$s.Description='AdmisionGo en este computador, para cuando la red bloquea la web';$s.Save()" 2>nul

if defined SIL powershell -NoProfile -ExecutionPolicy Bypass -File "%BASE%\configurar-admision.ps1" -Destino "%DEST%" -Base "%BASE%" -Web "%WEB2%" -Silencioso >nul 2>&1
if defined SIL goto fin

rem Lanzador silencioso para la tarea programada (sin abrir ninguna ventana)
set "VBS=%BASE%\admision-silencioso.vbs"
>"%VBS%" echo WScript.Quit CreateObject("WScript.Shell").Run("""%ACT%"" /silencioso", 0, True)
schtasks /create /tn "%TAREA%" /tr "wscript.exe \"%VBS%\"" /sc minute /mo 30 /f >nul 2>&1

rem Enlace admisionst:// solo para este usuario: la extension lo usa para actualizarse con un clic
reg add "HKCU\Software\Classes\admisionst" /ve /d "URL:Admision ST" /f >nul 2>&1
reg add "HKCU\Software\Classes\admisionst" /v "URL Protocol" /d "" /f >nul 2>&1
reg add "HKCU\Software\Classes\admisionst\shell\open\command" /ve /d "wscript.exe \"%VBS%\"" /f >nul 2>&1

rem Acceso directo en el escritorio (tambien si el escritorio esta en OneDrive)
powershell -NoProfile -Command "$e=[Environment]::GetFolderPath('Desktop');$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $e 'Actualizar Admision ST.lnk'));$s.TargetPath='%ACT%';$s.WorkingDirectory=$env:LOCALAPPDATA+'\AdmisionST';$s.IconLocation='%SystemRoot%\System32\shell32.dll,238';$s.Description='Actualiza la extension Admision Santo Tomas';$s.Save()" 2>nul

set "VER="
for /f "tokens=2 delims=:, " %%V in ('findstr /c:"\"version\"" "%DEST%\manifest.json"') do set "VER=%%~V"
powershell -NoProfile -Command "Set-Clipboard -Value ([Environment]::GetFolderPath('MyDocuments') + '\Santo Tom' + [char]0xE1 + 's\Extension Admision')" >nul 2>&1

echo.
echo   LISTO: Admision Santo Tomas version %VER%
echo   Carpeta: Documentos\Santo Tomas\Extension Admision
echo.
echo   Desde ahora la extension se actualiza sola.
powershell -NoProfile -ExecutionPolicy Bypass -File "%BASE%\configurar-admision.ps1" -Destino "%DEST%" -Base "%BASE%" -Web "%WEB2%"
echo.
echo   SI ES LA PRIMERA VEZ (o venias del .zip), en CADA navegador (Edge y Chrome):
echo     1. Abre  edge://extensions  (Edge)  o  chrome://extensions  (Chrome) y activa "Modo de desarrollador".
echo     2. Si tenias otra copia de AdmisionGo, quitala.
echo     3. Presiona "Cargar desempaquetada", pega con Ctrl+V y elige "Seleccionar carpeta".
echo        (la ruta de la carpeta ya esta copiada; es la misma para Edge y Chrome)
echo     4. Vuelve a ejecutar este instalador: activa el registro compartido en ese navegador.
echo.
echo   SI YA LA TENIAS INSTALADA DESDE AQUI: no hagas nada, se activa sola.
echo.
pause
:fin
exit /b 0

:error
if defined SIL exit /b 1
echo.
echo   No se pudo descargar la extension desde GitHub.
echo   Si estas en la red de la oficina, vuelve a intentarlo en unos minutos.
echo   Si sigue igual, avisale a Eduardo con una foto de esta ventana.
pause
exit /b 1
