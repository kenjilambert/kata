@echo off
rem Publica o site no Cloudflare Pages A PARTIR DESTA MAQUINA (precisa de
rem internet, Node e do login do wrangler ja feito aqui: "npx wrangler login").
rem O jeito normal de publicar e so dar git push na main (o GitHub Actions
rem faz o resto) - este arquivo e o plano B, se o Actions nao estiver
rem funcionando. Ele roda o build de assets, os testes, e sobe so os arquivos
rem do site. Se os testes falharem, NAO publica.
rem Com /auto (publicar.cmd /auto) nao espera tecla no fim: e o que o Claude usa.
setlocal
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
where py >nul 2>nul && (set PY=py) || (set PY=python)

echo [1/4] build de assets (importmap, hashes, CSP)
%PY% tools\build-assets.py || goto :erro

echo [2/4] testes
call npm test || goto :erro

echo [3/4] montando a pasta publicada
if exist dist rmdir /s /q dist
mkdir dist
copy /y index.html dist\ >nul
copy /y 404.html dist\ >nul
copy /y _headers dist\ >nul
copy /y _redirects dist\ >nul
copy /y sw.js dist\ >nul
copy /y manifest.json dist\ >nul
copy /y robots.txt dist\ >nul
copy /y sitemap.xml dist\ >nul
xcopy /e /i /q fonts dist\fonts >nul
xcopy /e /i /q icons dist\icons >nul
xcopy /e /i /q embed dist\embed >nul
xcopy /e /i /q sobre dist\sobre >nul
xcopy /e /i /q en dist\en >nul
xcopy /e /i /q privacidade dist\privacidade >nul
xcopy /e /i /q src dist\src >nul

echo [4/4] publicando no Cloudflare Pages (projeto kata)
call npx -y wrangler@latest pages deploy dist --project-name kata --branch main || goto :erro
rmdir /s /q dist
echo.
echo Publicado. Confira em https://kata.kenjilambert.com
if /i not "%~1"=="/auto" pause
exit /b 0

:erro
echo.
echo DEU ERRO - nada foi publicado. Leia a mensagem acima. Se for o build ou
echo os testes, o site em producao continua como estava.
if /i not "%~1"=="/auto" pause
exit /b 1
