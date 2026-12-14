# Script de lancement de l'émulateur Android et de l'app Lift
# Lancer depuis la racine du projet : .\lancer.ps1

Write-Host "=== Lancement de l'émulateur Android Pixel_8 ===" -ForegroundColor Cyan

# Démarrer l'émulateur
Write-Host "Démarrage de l'émulateur..." -ForegroundColor Yellow
$emulatorPath = "C:\Users\Utilisateur\AppData\Local\Android\Sdk\emulator\emulator.exe"
& Start-Process -FilePath $emulatorPath -ArgumentList "-avd", "Pixel_8", "-no-snapshot-save", "-gpu host" -Wait -RedirectStandardOutput "$env:USERPROFILE\Desktop\emu_output.log" -RedirectStandardError "$env:USERPROFILE\Desktop\emu_error.log"

# Attendre que l'émulateur soit prêt (polling ADB)
Write-Host "Attente du démarrage de l'émulateur..." -ForegroundColor Yellow
$maxAttempts = 40
$attempt = 0
while ($attempt -lt $maxAttempts) {
    $devices = & "C:\Users\Utilisateur\AppData\Local\Android\Sdk\platform-tools\adb.exe" devices 2>$null
    if ($devices -match "emulator-5554\s+device") {
        Write-Host "Émulateur détecté !" -ForegroundColor Green
        break
    }
    $attempt++
    Start-Sleep 3
}

if ($attempt -eq $maxAttempts) {
    Write-Warning "Attention : l'émulateur met du temps à démarrer, on continue quand même."
}

# Installer/mettre à jour l'APK depuis GitHub releases
Write-Host "Installation de l'APK Lift depuis GitHub..." -ForegroundColor Yellow
$apkUrl = "https://github.com/pawan67/lift/releases/download/v0.35.0/lift-0.35.0-63-c6d9b11.apk"
$apkPath = "$env:USERPROFILE\Downloads\lift-arm64.apk"

# Télécharger si nécessaire
if (-not (Test-Path $apkPath)) {
    Write-Host "Téléchargement de l'APK..." -ForegroundColor Cyan
    $wc = New-Object System.Net.WebClient
    $wc.DownloadFile($apkUrl, $apkPath)
}

# Installer l'APK
Write-Host "Installation de l'APK..." -ForegroundColor Cyan
& "C:\Users\Utilisateur\AppData\Local\Android\Sdk\platform-tools\adb.exe" install -r "$apkPath" > $null 2>&1

# Lancer l'application
Write-Host "Lancement de l'application Lift..." -ForegroundColor Yellow
& "C:\Users\Utilisateur\AppData\Local\Android\Sdk\platform-tools\adb.exe" shell am start -n "com.lift.app/.MainActivity" > $null 2>&1

Write-Host "=== Tout est prêt ! ===" -ForegroundColor Green
Write-Host "L'application Lift s'affiche sur l'émulateur Pixel_8" -ForegroundColor Yellow