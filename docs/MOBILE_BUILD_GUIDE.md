# MediFlow AI — Android Mobile Build & Play Store Prep Guide

## Current Configuration

- **App Name:** MediFlow AI
- **Package Identifier:** `com.mediflow.ai`
- **Version:** `1.0.0`
- **Expo SDK:** `~58.1.4` (React Native `0.88.2`, React `19.3.0`, TypeScript `~6.0.3`, `expo-secure-store` `~58.0.4`)
- **Icons & Splash:** `mobile/assets/icon.png`, `adaptive-icon.png`, `splash.png`
- **EAS Build Profiles:** [mobile/eas.json](file:///c:/Users/Admin/Downloads/VINAY APP/mobile/eas.json) (`development`, `preview` APK, `production` AAB)

## Local Testing (Expo Go)

```powershell
cd mobile
npm ci
npx tsc --noEmit
npx expo start
```

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to your PC's LAN IP (`http://<LAN-IP>:5000/api`) for physical smartphone testing. **Never use `localhost` for production builds.**

## Building APK / AAB with EAS (Requires Expo Account)

```powershell
npm install -g eas-cli
eas login
cd mobile
eas init                        # Replaces placeholder projectId in app.json
eas build -p android --profile preview      # Generates installable APK
eas build -p android --profile production   # Generates signed AAB for Play Store
```

> **Note:** No APK or AAB artifact has been generated yet in this environment. Never commit Android signing keystores (`.jks`, `.keystore`) or credentials to Git.

## Google Play Store Submission Checklist (Draft for Review)

- [ ] Replace `mediflow-ai-prod` placeholder in `mobile/app.json` via `eas init`
- [ ] Real device testing screenshots (no fabricated mockups)
- [ ] Hosted Privacy Policy URL (`/privacy-policy`) and Terms (`/terms-and-conditions`)
- [ ] Account deletion request URL / in-app flow
- [ ] Complete Data Safety form & Health Apps declaration honestly reflecting actual data collection
- [ ] Support email address and legal review sign-off
- [ ] Explicit user approval before submission
