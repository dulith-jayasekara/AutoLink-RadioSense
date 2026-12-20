# AutoLink RadioSense — Android APK Build Guide

**Platform:** Windows · **Build service:** Expo Application Services (EAS)

## 1. Purpose

Build an installable Android APK for the Expo mobile app in `mobile-app/`.

## 2. Build steps

Open PowerShell and change to the app directory:

```powershell
cd "D:\AutoLink RadioSense\Multihop Routing\Programming\AutoLink RadioSense\mobile-app"
```

Sign in to an Expo account with access to the project (`duliths-team`):

```powershell
npx eas-cli login
npx eas-cli whoami
```

The existing Expo configuration already links the project. `eas.json` contains the `preview` profile for an internally distributed APK, and `app.json` sets the Android package identifier to `com.duliths.autolinkradiosense`.

Start the Android build:

```powershell
npx eas-cli build --platform android --profile preview
```

Follow any prompts, including Android signing-key setup. When the cloud build completes, use the EAS build page or link shown in the terminal to download the APK.

## 3. Install on a phone

Open the APK download link on the Android phone, download the file, and install it. If Android blocks the installation, allow “Install unknown apps” for the browser or file manager used to open the APK.

Keep the Expo account signed in only as needed to build. The current app uses demo data; producing an APK does not connect it to ESP32 hardware.