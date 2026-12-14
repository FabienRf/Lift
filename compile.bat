@echo off
title Compilation APK Android x86_64
cd /d "%~dp0"

echo.
echo === Compilation de l'APK Android (x86_64) ===
echo.

pushd apps\mobile
echo Installation des dépendances...
pnpm install --frozen-lockfile 2>&1 | find /i "progress" >nul
echo Préparation native (expo prebuild)...
pnpm exec expo prebuild --platform android --no-install 2>&1 | find /i "progress" >nul
pushd android
echo Augmentation des limites mémoire Gradle...
echo org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=2g >> gradle.properties
echo kotlin.daemon.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=1g >> gradle.properties
echo sdk.dir=C:\Users\Utilisateur\AppData\Local\Android\Sdk > local.properties
echo Nettoyage des anciens builds...
rd /s /q build 2>nul
rd /s /q .cxx 2>nul
rd /s /q .gradle 2>nul
echo Compilation Gradle pour x86_64 (émulateur Pixel_8)...
call .\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64 --console=plain
popd
popd

echo.
echo === Compilation terminée ===
echo L'APK se trouve dans: apps\mobile\android\app\build\outputs\apk\release\
echo.
pause