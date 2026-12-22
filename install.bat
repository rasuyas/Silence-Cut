@echo off
setlocal
set "SRC=%~dp0."
set "DEST=%APPDATA%\Adobe\CEP\extensions\SilenceCut"

echo Copying the panel to "%DEST%"
robocopy "%SRC%" "%DEST%" index.html LICENSE >nul
if errorlevel 8 goto :failed
for %%d in (CSXS host js) do (
    robocopy "%SRC%\%%d" "%DEST%\%%d" /e >nul
    if errorlevel 8 goto :failed
)

echo Allowing unsigned CEP extensions
for %%v in (9 10 11 12 13 14) do (
    reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
    if errorlevel 1 goto :failed
)

where ffmpeg >nul 2>&1
if errorlevel 1 echo WARNING: ffmpeg is not on your PATH. Install it, or set its location in the panel under "ffmpeg path".

echo.
echo Done. Restart Premiere Pro and open Window ^> Extensions ^> Silence Cut.
pause
exit /b 0

:failed
echo.
echo Install failed.
pause
exit /b 1
