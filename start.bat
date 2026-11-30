@echo off
cd /d "%~dp0"
echo Dang khoi dong KanjiCube Studio tai http://localhost:8770 ...
start "" "http://localhost:8770/#/home"
python -m http.server 8770 --bind 127.0.0.1
pause
