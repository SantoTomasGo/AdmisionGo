@echo off
chcp 65001 >nul
rem AdmisionGo en este computador (http://localhost:5174). Baja la ultima copia compilada
rem desde la rama "sitio-compilado" del repositorio y la sirve solo para este equipo.
setlocal
cd /d "%~dp0.."
set DESTINO=%USERPROFILE%\Documents\Santo Tomás\AdmisionGo Local
echo Bajando la ultima version de AdmisionGo...
git fetch -q origin sitio-compilado || (echo No pude bajar la version nueva; uso la que ya tengo.)
if exist "%DESTINO%" rmdir /s /q "%DESTINO%"
mkdir "%DESTINO%"
git archive origin/sitio-compilado | tar -x -C "%DESTINO%"
start "" "http://localhost:5174/#/atender"
echo AdmisionGo local abierto en http://localhost:5174  (no cierres esta ventana mientras la uses)
node scripts\servir.mjs "%DESTINO%" 5174
