# AutoLink RadioSense — Mobile App Development Setup

**Platform:** Windows x64 · **Target:** Android · **Baseline verified:** 12 December 2026

## 1. Purpose and architecture

The React Native mobile application replaces the captive portal and acts as the frontend for the ESP32 backend. It will acquire GPS data and user input, exchange data over local Wi-Fi and display hazard messages received by the ESP32 via LoRa. Core routing and hazard-processing algorithms remain in the firmware. No separate production Node.js or cloud backend is required.

Keep both components in the existing Git repository:

```text
AutoLink RadioSense/
├── src/              # ESP32 firmware
├── include/
├── lib/
├── test/
├── docs/
├── mobile-app/       # React Native + Expo + TypeScript
├── platformio.ini
└── .gitignore
```

## 2. Software and version baseline

These are the versions observed on the first development laptop, not a requirement to install every identical patch version. Use compatible versions and the committed npm lockfile to reproduce the application dependencies.

| Software | Verified version / configuration | Purpose |
|---|---|---|
| Visual Studio Code | 1.149.0 x64 | Primary IDE |
| Git | 2.56.0.windows.1 | Version control |
| PlatformIO Core | 6.2.0 | Existing ESP32 development |
| Node.js | 26.15.0 | JavaScript runtime |
| npm / npx | 11.21.3 | Package management / command execution |
| Microsoft OpenJDK | 17.0.21.1 LTS | Android native build toolchain |
| Android Studio | AI-262.10968.63.2623.17128235 | SDK and emulator management (build identifier) |
| Android Emulator | 37.3.10 | Virtual smartphone |
| Android Platform-Tools | 37.0.3 (ADB 1.0.41) | Device communication |
| Android Command-line Tools | 24.0.0 | SDK management |
| Android CLI | 1.1.17123800 | SDK CLI replacement |
| Expo | 58.1.2 | React Native framework/tooling |
| React Native | 0.88.2 | Mobile framework |
| React | 19.3.0 | UI library |
| TypeScript | 6.0.3 | Application language |
| Metro | Template-managed; exact version not recorded | Development bundler |
| Expo Go | Compatible SDK 58 client; exact version not recorded | Initial application testing |

### VS Code extensions

Install **Expo Tools** (Expo), **ESLint** (Microsoft), and **Prettier – Code formatter** (Prettier). React Native Tools and ES7+ React/Redux/React-Native snippets are optional. Retain PlatformIO IDE and use Codex or GitHub Copilot as needed. Extension patch versions were not recorded; use stable compatible releases. Expo Tools is optional IDE support, not the Expo framework itself.

## 3. Install and verify essential software

Official downloads: [VS Code](https://code.visualstudio.com/), [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/en/download), [Microsoft OpenJDK](https://learn.microsoft.com/en-us/java/openjdk/download), [Android Studio](https://developer.android.com/studio).

1. Install VS Code and Git if missing. Retain the existing PlatformIO installation for firmware work.
2. Install Node.js 26.15.0 (the working baseline); npm and npx are bundled. Enable PATH integration.
3. Install Microsoft OpenJDK 17 (verified patch 17.0.21.1). Enable JAVA_HOME and PATH options if offered. Existing Java versions may remain installed.
4. Install Android Studio with Android Virtual Device support. Launch it and complete the **Standard** setup wizard. Accept required licences. No Android Studio project needs to be created.
5. Reopen PowerShell after installations and verify:

```powershell
code --version
git --version
node -v
npm -v
npx -v
java -version
javac -version
echo $env:JAVA_HOME
where.exe java
Get-Content 'C:\Program Files\Android\Android Studio\build.txt'
```

If `pio` is not recognized in ordinary PowerShell, verify the existing PlatformIO installation directly (default location):

```powershell
& "$env:USERPROFILE\.platformio\penv\Scripts\pio.exe" --version
```

Alternatively use the PlatformIO Core CLI within VS Code. No global PATH change is required for PlatformIO.

## 4. Configure Java 17

If `java -version` still returns Java 21 or another JDK, locate and verify Microsoft JDK 17:

```powershell
$jdk17 = Get-ChildItem 'C:\Program Files\Microsoft' -Directory -Filter 'jdk-17*' | Select-Object -First 1
$jdk17.FullName
& "$($jdk17.FullName)\bin\java.exe" -version
& "$($jdk17.FullName)\bin\javac.exe" -version
```

Temporary test in the current shell:

```powershell
$env:JAVA_HOME = $jdk17.FullName
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
javac -version
```

Permanent configuration: press `Win + R`, enter `sysdm.cpl`, then **Advanced → Environment Variables**. Set User and System `JAVA_HOME` consistently to the actual JDK 17 directory (or remove a conflicting User variable). On the first laptop this was `C:\Program Files\Microsoft\jdk-17.0.21.103-hotspot`.

In System `Path`, place `%JAVA_HOME%\bin` above Oracle Java paths, or use the actual JDK 17 bin directory. Do not delete unrelated PATH entries. Administrator access may be required for System changes.

Close PowerShell and VS Code completely, reopen, and verify without the temporary commands:

```powershell
java -version
javac -version
where.exe java
echo $env:JAVA_HOME
[Environment]::GetEnvironmentVariable('JAVA_HOME','User')
[Environment]::GetEnvironmentVariable('JAVA_HOME','Machine')
```

Expected: Java and javac 17, with Microsoft JDK 17 first in the executable search order.

## 5. Android SDK installation

From Android Studio's welcome screen select **More Actions → SDK Manager**. Enable **Show Package Details**. Select the Android 17 / API 37 platform and one x86_64 Android 17 system image for an Intel/AMD laptop. Under SDK Tools install the Build-Tools, Platform-Tools, Command-line Tools and Emulator. Apply and accept licences.

| SDK package | Version observed | Setup guidance |
|---|---|---|
| `platforms/android-37.0` | 2.0.0 | Selected compilation platform |
| `system-images/android-37.0/google_apis/x86_64` | 8.0.0 | One suitable Android 17 emulator image |
| `build-tools/36.0.0` | 36.0.0 | Installed baseline |
| `platform-tools` | 37.0.3 | Required |
| `cmdline-tools/latest` | 24.0.0 | SDK CLI |
| `emulator` | 37.3.10 | Required |
| `extras/google/usb_driver` | 13.0.0 | Optional physical-device support |
| `ndk/30.0.16248370` | 30.0.16248370 | Installed; native build compatibility not yet tested |
| `cmake/4.1.2` | 4.1.2 | Installed; native build compatibility not yet tested |

The first laptop also had these optional packages installed. They do not need to be duplicated for the initial setup:

| Optional package | Observed revision |
|---|---|
| `platforms/android-36.1` | 1.0.0 |
| `sources/android-36.1` | 1.0.0 |
| `sources/android-37.0` | 2.0.0 |
| `system-images/android-36.1/google_apis/x86_64` | 4.0.0 |
| `system-images/android-36.1/google_apis_playstore/x86_64` | 4.0.0 |
| `system-images/android-37.0/google_apis_playstore/x86_64` | 8.0.0 |

Reuse a compatible system image already installed. Do not download all four images merely to reproduce the first laptop. The precise native build SDK, NDK, CMake and Gradle requirements must be confirmed during the first native build; Expo Go success does not verify them.

## 6. Configure ANDROID_HOME and PATH

Copy the actual SDK location from SDK Manager. Default location: `C:\Users\<username>\AppData\Local\Android\Sdk`.

```powershell
$SdkPath = "$env:LOCALAPPDATA\Android\Sdk"
# Replace $SdkPath if SDK Manager shows a different location.
Test-Path $SdkPath
Test-Path "$SdkPath\platform-tools\adb.exe"
Test-Path "$SdkPath\emulator\emulator.exe"
Test-Path "$SdkPath\cmdline-tools\latest\bin\sdkmanager.bat"
[Environment]::SetEnvironmentVariable('ANDROID_HOME',$SdkPath,'User')
```

In **Environment Variables → User variables → Path → Edit**, add these entries individually:

```text
%ANDROID_HOME%\platform-tools
%ANDROID_HOME%\emulator
%ANDROID_HOME%\cmdline-tools\latest\bin
```

Reopen PowerShell and VS Code, then verify:

```powershell
echo $env:ANDROID_HOME
adb --version
emulator -version
sdkmanager --version
sdkmanager --list_installed
sdkmanager --licenses
```

On the first laptop, `sdkmanager` displayed a deprecation warning and automatically initialized Android CLI 1.1.17123800. The installed-package listing still worked. This warning alone is not an installation failure; consult `android sdk --help` if using the replacement CLI directly. No `android init` was required for our setup.

## 7. Configure and run the virtual smartphone

1. In Task Manager → Performance → CPU, confirm **Virtualization: Enabled**. Enable Intel VT-x / AMD-V in BIOS if needed.
2. In Windows Features (`optionalfeatures.exe`), enable **Windows Hypervisor Platform** if necessary, and restart Windows.
3. Verify acceleration with `emulator -accel-check`. The first laptop reported `WHPX ... is installed and usable`.
4. In Android Studio → **More Actions → Virtual Device Manager**, create a phone using Android 17 / API 37, x86_64, and an installed Google APIs or Google Play image.

Suggested AVD settings: Pixel 7 hardware profile, 2–4 GB RAM, 2–4 CPU cores, 8 GB internal storage, automatic graphics, portrait. These were recommended settings; the exact hardware profile and resource settings on the first laptop were not recorded. Its actual AVD name was `AutLink-Mobile` (note spelling).

Launch from Device Manager or PowerShell:

```powershell
emulator -list-avds
Start-Process emulator.exe -ArgumentList '-avd','AutLink-Mobile'
```

Use your own AVD name if different. After the home screen appears:

```powershell
adb devices
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
adb shell getprop sys.boot_completed
```

Expected: `emulator-5554 device` (ID may vary), Android 17, API 37 and boot status `1`. ADB connectivity was successfully established on the first laptop.

### Troubleshooting: ADB offline

After the phone finishes booting, try:

```powershell
adb reconnect offline
adb devices
# If still offline:
adb kill-server
adb start-server
adb devices
```

If needed, close the emulator and cold boot it:

```powershell
emulator -avd AutLink-Mobile -no-snapshot-load
```

### Troubleshooting: emulator window outside the screen

This occurred on the first laptop and was resolved. The exact successful final action was not recorded.

- Select the emulator using `Alt+Tab`, then `Alt+Space`, `M`, an arrow key, and move the window into view.
- If the position resets, close the emulator completely before editing its saved configuration (default AVD path):

```powershell
adb -s emulator-5554 emu kill
# Wait until the emulator process has closed.
notepad "$env:USERPROFILE\.android\avd\AutLink-Mobile.avd\emulator-user.ini"
```

Back up the file before editing. If the following keys exist, try these values:

```ini
window.x = 100
window.y = 100
window.scale = 0.300000
```

```powershell
Start-Process emulator.exe -ArgumentList '-avd','AutLink-Mobile','-no-snapshot-load'
```

If needed, test Windows display scaling at 100%, the emulator executable's high-DPI compatibility settings, or Android Studio's embedded emulator under **Settings → Tools → Emulator → Launch in the Running Devices tool window**. No device wipe or system-image reinstall is necessary for ordinary window-position problems.

## 8. Set up the React Native project

**Choose one path only.** Team members should use Path A once the existing application and lockfile are committed. Path B records how the initial application was created.

### Path A — Existing shared repository (recommended for teammates)

Clone or update the correct team branch using Git, then open the repository root in VS Code. Do not generate a second mobile application over the existing source.

```powershell
# From the existing repository root:
Test-Path platformio.ini
Test-Path mobile-app/package-lock.json
cd mobile-app
npm ci
```

`npm ci` installs the lockfile's exact dependency tree. It requires a consistent committed package.json and package-lock.json. It replaces existing node_modules; use it for a fresh setup, not unnecessarily for every session.

### Path B — First-time project creation only

From the repository root (where `platformio.ini` is located):

```powershell
Get-Location
Test-Path platformio.ini
npx create-expo-app@latest mobile-app --template blank-typescript@58
cd mobile-app
```

The Blank TypeScript template generates the initial application and installs React Native, React, Expo, TypeScript and Metro dependencies. Do not manually install them globally. The template command reflects the original setup; future template releases may resolve different patch versions.

### Verify dependencies

```powershell
npm ls expo react react-native typescript --depth=0
npx expo-doctor
```

Observed baseline: Expo 58.1.2, React Native 0.88.2, React 19.3.0 and TypeScript 6.0.3.

### Known Expo patch mismatch

During setup, Expo recommended `~58.1.3`, but npm returned `ETARGET` when attempting to install it. Expo 58.1.2 was the working baseline. Expo Doctor subsequently passed **19/20 checks**, with only this patch mismatch reported.

```powershell
npm config get registry
npm view expo@58.1.3 version --prefer-online
```

If the registry cannot resolve 58.1.3 and the manifest incorrectly requests it, restore the known baseline:

```powershell
npm install expo@58.1.2 --save-exact
npm ls expo react react-native typescript --depth=0
npx expo-doctor
```

Do not repeatedly accept the unavailable update or delete the lockfile. Once the team confirms a compatible update is available, update deliberately, test and commit the revised lockfile. Registry availability can change; do not assume 58.1.3 remains unavailable.

## 9. Run and test the application

Keep the emulator running and execute from `mobile-app/`:

```powershell
adb devices
npx expo start --go
```

Press **a** in the Metro terminal to open Android. Expo may download/install its compatible Expo Go client. If necessary, allow local development network access through Windows Firewall. Stop Metro with `Ctrl+C`.

Open `mobile-app/App.tsx` and change the starter text to `Welcome to AutoLink RadioSense!`. Save with `Ctrl+S`. Verify the text appears on the emulator and subsequent edits update via Fast Refresh. The welcome screen was successfully displayed on the first laptop.

For ordinary development sessions, start the AVD, open the repository in VS Code, enter `mobile-app`, and run `npx expo start --go`. No manual APK installation is required for routine TypeScript changes.

## 10. Git and team reproducibility

Before sharing the project, verify from the repository root:

```powershell
git status
Test-Path mobile-app/.git
git check-ignore mobile-app/node_modules mobile-app/.expo
```

If an independent nested `.git` exists, inspect it and preserve any needed history before removing only the nested metadata. Never delete the root `.git`.

Commit application source, assets, app.json, package.json, package-lock.json, tsconfig.json and relevant documentation. Exclude node_modules, .expo, local secrets and build artifacts. Retain the Expo-generated ignore rules. The team should use the same committed lockfile rather than independently generating new projects. Git integration and the initial commit have not yet been confirmed.

## 11. Current completion status and next steps

**Completed:** essential tools, Java configuration, Android SDK and PATH, WHPX acceleration, AVD creation, ADB communication, emulator window correction, React Native/Expo initialization, Metro startup and first application display.

**Outstanding:** Expo patch warning, standalone native build, physical phone/ESP32 integration, and final Git integration. Fast Refresh should be explicitly verified with a subsequent saved edit if not already done.

The following packages are planned, **not confirmed installed**. Install them through Expo to select SDK-compatible versions when beginning the next phase:

```powershell
# Future phase only; run inside mobile-app.
npx expo install expo-location expo-network expo-dev-client
# If background GPS is required:
npx expo install expo-task-manager
# After setting app identity and native configuration:
npx expo run:android
# Subsequent native development sessions:
npx expo start --dev-client
```

Expo Network monitors connectivity; automatic Wi-Fi scanning/connection may require native Android integration. Native build dependencies and release APK signing will be verified separately. No final standalone APK has been produced yet.

## Official references

- [Expo project creation](https://docs.expo.dev/more/create-expo/)
- [Expo Android emulator setup](https://docs.expo.dev/workflow/android-studio-emulator/)
- [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android Emulator](https://developer.android.com/studio/run/emulator)
- [Android environment variables](https://developer.android.com/tools/variables)
