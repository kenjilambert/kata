@echo off
rem Abre o Kata localmente, sem internet e sem nada instalado além do Python.
rem Dois cliques neste arquivo: sobe um servidor na pasta do site e abre o
rem navegador. Pra parar, feche esta janela (ou Ctrl+C).
setlocal
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py) || (set PY=python)
start "" "http://localhost:5543/?nocache=%RANDOM%"
echo Kata rodando em http://localhost:5543  (feche esta janela pra parar)
%PY% -m http.server 5543
