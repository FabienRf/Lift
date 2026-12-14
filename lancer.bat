@echo off
title Lancement emu + app Lift
cd /d "%~dp0"

echo.
echo === Lancement de l'émulateur Pixel_8 et de l'app Lift ===
echo.

echo Démarrage de l'émulateur...
"C:\Users\Utilisateur\AppData\Local\Android\Sdk\emulator\emulator.exe" -avd Pixel_8 -no-snapshot-save -gpu host start

echo Attente du démarrage de l'émulateur...
timeout /t 5 >nul
:wait_emu
adb devices | find "emulator-5554" >nul
if errorlevel 1 (
    timeout /t 3 >nul
    goto wait_emu
)

echo Installation de l'APK Lift depuis GitHub...
if not exist "%USERPROFILE%\Downloads\lift-arm64.apk" (
    echo Téléchargement de l'APK...
    powershell -Command "wc = New-Object System.Net.WebClient; wc.DownloadFile('https://github.com/pawan67/lift/releases/download/v0.35.0/lift-0.35.0-63-c6d9b11.apk', '%USERPROFILE%\Downloads\lift-arm64.apk')"
)
adb install -r "%USERPROFILE%\Downloads\lift-arm64.apk" >nul 2>&1

echo Lancement de l'application Lift...
adb shell am start -n "com.lift.app/.MainActivity" >nul 2>&1

echo.
echo === Tout est prêt ! ===
echo L'application Lift s'affiche sur l'émulateur Pixel_8
echo.
pause