# Compile l'APK pour un téléphone Android (arm64-v8a) et l'installe si un appareil est branché.
# Lancer : compile-phone.bat (ou .\compile-phone.ps1)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$adb = "$sdk\platform-tools\adb.exe"
$mobile = Join-Path $root 'apps\mobile'
$android = Join-Path $mobile 'android'

Push-Location $root
try {
  Write-Host '== Dépendances ==' -ForegroundColor Cyan
  pnpm install
  if ($LASTEXITCODE) { throw 'pnpm install a échoué' }

  if (-not (Test-Path $android)) {
    Push-Location $mobile
    Write-Host '== Expo prebuild ==' -ForegroundColor Cyan
    pnpm exec expo prebuild --platform android --no-install
    if ($LASTEXITCODE) { throw 'expo prebuild a échoué' }
    Pop-Location
  }

  Push-Location $android
  "sdk.dir=$($sdk -replace '\\','\\')" | Set-Content local.properties
  Add-Content gradle.properties "`norg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=2g`nkotlin.daemon.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=1g"
  Write-Host '== Gradle (arm64-v8a) ==' -ForegroundColor Cyan
  & .\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a -x lintVitalRelease --console=plain
  if ($LASTEXITCODE) { throw 'Gradle a échoué' }
  Pop-Location

  $apk = Get-ChildItem "$android\app\build\outputs\apk\release\*.apk" | Select-Object -First 1
  Copy-Item $apk.FullName (Join-Path $root 'Lift-phone.apk') -Force
  Write-Host "APK : $root\Lift-phone.apk" -ForegroundColor Green

  if (Test-Path $adb) {
    $devices = & $adb devices | Select-String "`tdevice$"
    if ($devices) {
      Write-Host '== Installation sur le téléphone ==' -ForegroundColor Cyan
      & $adb install -r (Join-Path $root 'Lift-phone.apk')
    } else {
      Write-Host 'Aucun téléphone détecté (débogage USB) : copiez Lift-phone.apk dessus.' -ForegroundColor Yellow
    }
  }
} finally {
  Set-Location $root
  Pop-Location -ErrorAction SilentlyContinue
}
