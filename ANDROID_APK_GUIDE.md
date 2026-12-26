# Pipe Master — Android APK Build Guide

Is environment mein Android SDK / Java installed nahi hai, isliye direct binary `.apk` file yahan compile nahi ho sakti.
Lekin maine aapke code section mein **real APK build karne wali files** add kar di hain:

- `capacitor.config.json` — Android app config (`Pipe Master`, package ID `com.pipemaster.game`)
- `.github/workflows/build-apk.yml` — Automatic cloud APK builder (GitHub Actions)

---

## Option 1: Free Cloud APK Build (Sabse Asaan — No Android Studio Needed)

1. Is project ko **GitHub** par push karein.
2. GitHub repo mein **Actions** tab open karein.
3. **"Build Android APK"** workflow par click karein (agar auto-start na ho to **"Run workflow"** dabayein).
4. Complete hone par neeche **Artifacts** section se **`PipeMaster-APK`** download karein — uske andar real installable **`app-debug.apk`** hogi (aapke Pipe Master icon ke saath!).

---

## Option 2: PWABuilder (1-Minute APK from Live Link)

1. App ko **Publish** karein aur live HTTPS URL copy karein.
2. [pwabuilder.com](https://www.pwabuilder.com) open karein aur URL paste karein.
3. **Package for stores → Android** par click karke `.apk` download karein.

---

## Option 3: Apne PC / Android Studio par Build karein

```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

Phir Android Studio mein: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## Google AdMob Setup (Complete!)

Sabhi real Google AdMob IDs configure ho chuki hain (`public/app-ads.txt` ke saath):
- **Publisher ID**: `pub-7381528584774606`
- **App ID**: `ca-app-pub-7381528584774606~5316783420` (APK build mein `AndroidManifest.xml` ke andar automatically inject hoti hai)
- **Banner Ad**: `ca-app-pub-7381528584774606/8768943273` (gameplay bottom bar)
- **Interstitial Ad**: `ca-app-pub-7381528584774606/5922967287` (har 3 levels complete hone ke baad `Next Level` par)
- **Native Ad**: `ca-app-pub-7381528584774606/3725692123` (Level Select screen par)
- **Rewarded Ad**: `ca-app-pub-7381528584774606/3683816759` (hints khatam hone par **`+2 Hints`**)

Ab bas GitHub par push karke **Actions → Build Android APK** run karein! *(Testing ke dauran apne phone par live ads par khud click na karein.)*


