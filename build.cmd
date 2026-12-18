@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22.2 or newer. & goto failed)
where go >nul 2>&1 || (echo Please install Go 1.24 or newer. & goto failed)
node build.cjs --public
if errorlevel 1 goto failed
echo Open build\UKD.exe to launch the player.
pause
exit /b 0
:failed
echo Build failed. See BUILD.md for setup instructions.
pause
exit /b 1
