@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   IMPORTADOR DIRETO DE CNHS PARA O SUPABASE
echo   Lendo: 08_cnhs_importar.sql
echo ============================================================
echo.
node "%~dp0importar_cnhs_direto.js" "%~dp008_cnhs_importar.sql"
echo.
pause
