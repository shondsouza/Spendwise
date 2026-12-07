# SpendWise for Android (Google Play)

This folder is a native Android project that ships SpendWise to the Play Store
as a **Trusted Web Activity (TWA)**: a small native app that opens the live site
(`https://spendwiseshon.vercel.app`) full screen in Chrome, with no browser UI.
It was generated with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap).

- Every Vercel deploy updates the app instantly. You only publish a new
  Play Store build when the Android shell changes (icon, name, colours, domain).
- Package name: **`com.shondsouza.spendwise`**. It is permanent once uploaded
  to Play, so change it in `twa-manifest.json` and `app/build.gradle` *before*
  the first upload if you want a different one.

| File | Purpose |
| --- | --- |
| `twa-manifest.json` | App settings: name, colours, start URL, icons, version |
| `app/build.gradle` | Build config. Release signing reads `keystore.properties` or env vars |
| `store_icon.png` | 512×512 icon for the Play listing |
| `../.github/workflows/android-release.yml` | CI build of the signed `.aab` |
| `../src/app/.well-known/assetlinks.json/route.ts` | Proves to Android that the site and app belong together |
| `../src/app/privacy/page.tsx` | Privacy policy and account-deletion page that Play requires |

---

## 1. Create the upload key (once)

You need a JDK (17 or newer). **Back up this file and its passwords.** If you lose
them you cannot publish updates. Never commit the file; it is git-ignored.

```bash
cd android
keytool -genkeypair -v -keystore android.keystore -alias spendwise \
  -keyalg RSA -keysize 2048 -validity 10000
cp keystore.properties.example keystore.properties   # then fill in the passwords
```

Get its SHA-256 fingerprint:

```bash
keytool -list -v -keystore android.keystore -alias spendwise | grep SHA256
```

## 2. Publish the fingerprint on the website

In Vercel → Project → Settings → Environment Variables (Production), add:

```
ANDROID_SHA256_CERT_FINGERPRINTS=AA:BB:CC:...   # the SHA256 from step 1
```

Redeploy, then check that
`https://spendwiseshon.vercel.app/.well-known/assetlinks.json` lists it.

Also check that these are set in production:

- `SUPABASE_SERVICE_ROLE_KEY`: without it, *Settings → Delete account* is
  disabled, and Play requires in-app account deletion for apps with sign-in.
- `NEXT_PUBLIC_SUPPORT_EMAIL` (optional): a contact address shown on `/privacy`.

## 3. Build the signed app bundle

**Option A: GitHub Actions (no Android SDK needed locally).** Add the repository
secrets below, then run *Actions → Android release build → Run workflow*. Pushing
a tag like `android-v1.0.0` runs it too. Download the `.aab` from the run's
artifacts.

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | output of `base64 -w0 android/android.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `spendwise` |
| `ANDROID_KEY_PASSWORD` | key password |

**Option B: locally.** Install Android Studio (or the command-line SDK with
JDK 17), then:

```bash
cd android
./gradlew bundleRelease      # → app/build/outputs/bundle/release/app-release.aab
./gradlew assembleRelease    # → an APK to sideload and test with adb install
```

## 4. Create the app in Play Console

1. Register a developer account at <https://play.google.com/console> (one-time
   US$25 fee). New personal accounts must run a **closed test with at least 12
   testers for 14 days** before they can publish to production.
2. *Create app* → name **SpendWise**, App, Free.
3. Upload the `.aab` to a testing track (internal testing first).
4. **Add Play's signing key to assetlinks.** Play re-signs your app with its own
   key. Copy the SHA-256 from *Test and release → Setup → App signing → App
   signing key certificate* and add it to `ANDROID_SHA256_CERT_FINGERPRINTS`,
   separated by a comma, keeping your upload key's too. Redeploy. **If you skip
   this, the app installed from Play shows a browser URL bar.**
5. Fill in the store listing and *App content*:
   - Privacy policy: `https://spendwiseshon.vercel.app/privacy`
   - Account deletion URL: `https://spendwiseshon.vercel.app/privacy#delete-account`
   - Data safety: collects email and name (account management), and financial
     info the user enters (app functionality). Data is encrypted in transit and
     users can request deletion. Not shared with third parties for ads. If the
     AI assistant is enabled, declare that financial info is sent to a service
     provider (Google Gemini) to generate answers.
   - Ads: none. Target audience: 18+. Category: Finance.
   - Assets: `store_icon.png` (512×512), a 1024×500 feature graphic, and at least
     2 phone screenshots.
   - Finance apps may be asked to fill in the *Financial features* declaration.
     SpendWise is a personal budgeting tracker with no loans or payments.

## 5. Releasing updates

Web changes need no new build. Just deploy to Vercel.

For a new Android build, bump `appVersionCode` (+1, must always increase) and
`appVersionName` in `twa-manifest.json` **and** `versionCode`/`versionName` in
`app/build.gradle`. Then rebuild (step 3) and upload.

If you change the web manifest (icons, colours, shortcuts), you can regenerate
this project with the Bubblewrap CLI:

```bash
npx @bubblewrap/cli update --manifest=./twa-manifest.json
```

## Troubleshooting

- **URL bar visible in the app:** the fingerprint on `/.well-known/assetlinks.json`
  doesn't match the key that signed the installed app. It is the Play signing
  key for Play installs and the upload key for sideloaded builds.
  Check it with Google's tester:
  `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://spendwiseshon.vercel.app&relation=delegate_permission/common.handle_all_urls`
- **Custom domain:** if you move off `spendwiseshon.vercel.app`, change `host`,
  `iconUrl`, `maskableIconUrl`, `webManifestUrl` and `fullScopeUrl` in
  `twa-manifest.json` and `hostName` in `app/build.gradle`, then ship a new build.
