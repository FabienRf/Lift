# Script de compilation de l'APK Android pour l'émulateur x86_64
# Lancer depuis la racine du projet : .\compile.ps1

Write-Host "=== Compilation de l'APK Android (x86_64) ===" -ForegroundColor Cyan

# Aller dans le dossier mobile
Push-Location ".\apps\mobile"

# Installer les dépendances si nécessaire
Write-Host "Installation des dépendances..." -ForegroundColor Yellow
pnpm install --frozen-lockfile 2>&1 | Write-Progress -PercentComplete 0 -Status "Installation en cours..."

# Préparation native (expo prebuild)
Write-Host "Préparation native (expo prebuild)..." -ForegroundColor Yellow
pnpm exec expo prebuild --platform android --no-install 2>&1 | Write-Progress -PercentComplete 0 -Status "Prebuild en cours..."

# Allez dans le dossier android
Push-Location ".\android"

# Augmentir les limites de mémoire Gradle
Add-Content gradle.properties "`norg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=2g`nkotlin.daemon.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=1g"
"sdk.dir=C:\\Users\\Utilisateur\\AppData\\Local\\Android\\Sdk" | Set-Content local.properties

# Nettoyer les builds précédents (problème de chemin Windows)
Write-Host "Nettoyage des anciens builds..." -ForegroundColor Yellow
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue build
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue .cxx
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue .gradle

# Compiler pour x86_64 (émulateur Pixel_8)
Write-Host "Compilation Gradle pour x86_64..." -ForegroundColor Yellow
& ".\gradlew.bat" :app:assembleRelease -PreactNativeArchitectures=x86_64 --console=plain 2>&1 | Write-Progress -PercentComplete 0 -Status "Compilation en cours..."

Pop-Location  # Retourner dans android
Pop-Location  # Retourner dans mobile

Write-Host "=== Compilation terminée ===" -ForegroundColor Green
Write-Host "L'APK se trouve dans: apps/mobile/android/app/build/outputs/apk/release/" -ForegroundColor Yellow