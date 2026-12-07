# Android / Google Play release: handoff and checklist

> **For Claude:** this file records the state of the Android (Play Store) work and
> everything still to do. Read all of it before acting. Work through the
> checklist in **Part 4** in order. Each step is marked **[USER]** (only the
> user can do it: accounts, payments, passwords, secrets) or **[CLAUDE]** (you
> can do it). For a [USER] step, guide the user and wait for them to confirm. Do
> not guess values, and never ask the user to paste passwords or keystore
> contents into chat. Tick boxes (`- [x]`) in this file as steps are completed,
> so the next session knows where things stand.
>
> Shorter user-facing guide: `android/README.md`. This file is the detailed one.

Last updated: 2026-12-07

---

## Part 1: What this is

SpendWise is a Next.js 15 app (App Router, middleware, Supabase SSR) deployed on
Vercel at **https://spendwiseshon.vercel.app**. It needs a server, so it can't
be bundled as an offline app (Capacitor static export would not work).

It ships to Google Play as a **Trusted Web Activity (TWA)**: a small native
Android app that opens the live site full screen in Chrome with no browser UI.
The project was generated with Google's Bubblewrap (`@bubblewrap/core` 1.28.1).

Consequences:
- **Web changes need no new Play release.** A Vercel deploy updates the app for
  everyone instantly.
- A new Play build (`.aab`) is only needed when the Android shell changes: app
  name, icon, colours, domain, shortcuts, or a required target-SDK bump.
- Full screen (no URL bar) only works if the site's
  `/.well-known/assetlinks.json` lists the SHA-256 fingerprint of the key that
  signed the installed app. **This is the most common thing to go wrong.**

### Fixed decisions (do not change without asking the user)

| Item | Value |
| --- | --- |
| Package name / applicationId | `com.shondsouza.spendwise` (permanent after first Play upload) |
| App name / launcher name | `SpendWise` |
| Host | `spendwiseshon.vercel.app` |
| Start URL | `/dashboard?source=pwa` |
| Key alias | `spendwise` |
| Keystore file name | `android/android.keystore` (git-ignored) |
| Version | versionCode `1`, versionName `1.0.0` |
| minSdk / targetSdk / compileSdk | 24 / 36 / 36 |
| Status/nav bar colours | light `#F5F5F7`, dark `#000000` |
| Fallback when Chrome is missing | Custom Tabs |
| Notifications | disabled |

---

## Part 2: What is already done (verified 2026-12-07)

**These files are not committed yet.** See step 4.1.

### New files
- `android/`: the full Gradle project for the TWA.
  - `android/twa-manifest.json`: Bubblewrap config (source of truth for app settings).
  - `android/app/build.gradle`: build config. I added a **release signing
    block** that reads `android/keystore.properties` locally, or the env vars
    `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`
    and `ANDROID_KEY_PASSWORD` in CI. Without either, the release build is
    unsigned.
  - `android/build.gradle`: replaced the dead `jcenter()` with `mavenCentral()`.
  - `android/.gitignore`: ignores build output, `*.keystore`, `*.jks`,
    `keystore.properties`, `*.apk`, `*.aab`.
  - `android/keystore.properties.example`: template for local signing.
  - `android/store_icon.png`: 512×512 Play listing icon.
  - `android/README.md`: short user guide.
- `src/app/.well-known/assetlinks.json/route.ts`: serves Digital Asset Links.
  Reads `ANDROID_SHA256_CERT_FINGERPRINTS` (comma-separated; trimmed and
  uppercased) and `ANDROID_PACKAGE_NAME` (default `com.shondsouza.spendwise`).
  Returns `[]` when no fingerprint is set.
- `src/app/privacy/page.tsx`: public privacy policy. Has an
  `id="delete-account"` section for Play's account-deletion URL. Shows a
  contact email only if `NEXT_PUBLIC_SUPPORT_EMAIL` is set.
- `.github/workflows/android-release.yml`: builds the signed `.aab` and `.apk`
  on GitHub. Triggers: manual (`workflow_dispatch`) or pushing a tag
  `android-v*`. Uploads them as the artifact `spendwise-android-<run>`.

### Modified files
- `src/middleware.ts`: the matcher now skips `.well-known/`, so Supabase auth
  doesn't run on it.
- `src/app/sitemap.ts`: added `/privacy`.
- `.env.example`: documented `ANDROID_SHA256_CERT_FINGERPRINTS`,
  `ANDROID_PACKAGE_NAME` and `NEXT_PUBLIC_SUPPORT_EMAIL`.

### Verification done
- `./gradlew bundleRelease assembleRelease` → **BUILD SUCCESSFUL** with a
  throwaway test key, using the env-var signing path CI uses (JDK 17, Android
  SDK platform 36, build-tools 35.0.0, Gradle 8.11.1, AGP 8.9.1).
- `aapt2` on the APK: package `com.shondsouza.spendwise`, versionCode 1,
  targetSdk 36, launch URL `https://spendwiseshon.vercel.app/dashboard?source=pwa`,
  asset statement pointing at `https://spendwiseshon.vercel.app`.
- `apksigner verify`: signed correctly.
- The `assetlinks.json` output matched the test key's `keytool` fingerprint byte
  for byte, including when the env value was lowercase with extra spaces.
- `/privacy` returns 200 and renders correctly on mobile, in light and dark mode.
- `npm run type-check`, eslint, `npm test` (80/80) and `npm run build` all pass.

### Not yet verified
- The GitHub Actions workflow has never run (it needs the secrets from step 4.4).
- The app hasn't been installed on a real phone or emulator.
- Google sign-in hasn't been tested inside the TWA. It should work, because a
  TWA is real Chrome, not a WebView, so Google allows OAuth.
- `src/app/sitemap.ts` fails `prettier --check`. That was already the case
  before this work, and it's unrelated.

---

## Part 3: Environment notes for Claude

- This machine has **no Android SDK**, and the system Java is **JDK 25, which
  is too new for Gradle 8.11** (it supports up to Java 23). To build locally,
  use a temporary toolchain in the session scratchpad, never inside the repo:
  ```bash
  S=<scratchpad dir>
  mkdir -p $S/jdk $S/sdk/cmdline-tools
  curl -sL "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse" -o $S/jdk17.tgz
  tar xzf $S/jdk17.tgz -C $S/jdk --strip-components=1
  curl -sL https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -o $S/clt.zip
  unzip -q $S/clt.zip -d $S/sdk/cmdline-tools && mv $S/sdk/cmdline-tools/cmdline-tools $S/sdk/cmdline-tools/latest
  export JAVA_HOME=$S/jdk ANDROID_HOME=$S/sdk PATH=$S/jdk/bin:$PATH
  yes | $S/sdk/cmdline-tools/latest/bin/sdkmanager --sdk_root=$ANDROID_HOME --licenses
  $S/sdk/cmdline-tools/latest/bin/sdkmanager --sdk_root=$ANDROID_HOME "platforms;android-36" "build-tools;35.0.0" "platform-tools"
  ```
  To keep the repo clean, build in a **copy** of `android/`: the build writes
  `app/src/main/res/xml/shortcuts.xml` and `build/` folders. If `./gradlew`
  fails to download its distribution, retry. That failure has been a one-off
  network error.
- Useful checks on a built APK:
  ```bash
  $ANDROID_HOME/build-tools/35.0.0/aapt2 dump badging app-release.apk | grep -E "^package|targetSdk"
  $ANDROID_HOME/build-tools/35.0.0/apksigner verify --print-certs app-release.apk
  ```
- Live DB note (from memory): the production Supabase project is
  `dyjzwlnzsoremugsnvct` (Singapore). The Supabase MCP sees a **different**
  project, so don't run SQL there assuming it's production.
- Repo rules: commit or push only when the user asks; if on `main`, branch
  first. Recent PRs use conventional commit titles (`feat(...)`, `fix(...)`).

---

## Part 4: Checklist of what's left

### 4.1 Commit the work [CLAUDE, once the user approves]
- [ ] Create a branch (e.g. `feat/android-twa`), stage only these paths:
      `android/`, `.github/workflows/android-release.yml`,
      `src/app/.well-known/`, `src/app/privacy/`, `src/middleware.ts`,
      `src/app/sitemap.ts`, `.env.example`, `docs/android-play-store-release.md`.
      **Do not** stage `.claude/` or `.playwright-mcp/`.
- [ ] Before committing, confirm no keystore or `keystore.properties` exists
      under `android/` (`git status` should not list them; they're git-ignored).
- [ ] Open a PR, then merge it once the user says to, so Vercel deploys
      `/privacy` and `/.well-known/assetlinks.json` to production.
- [ ] After the deploy, check:
      `curl -s https://spendwiseshon.vercel.app/.well-known/assetlinks.json` → `[]` (no fingerprint yet)
      and `curl -sI https://spendwiseshon.vercel.app/privacy` → 200.

### 4.2 Review the privacy policy [USER, Claude can help edit]
- [ ] The user reads `/privacy` and confirms it is accurate. It is their legal
      statement. Things to confirm with the user:
  - Is the AI assistant (Gemini) live in production? If not, that paragraph
    could stay, but the Data safety form (4.7) must match it.
  - Is "backups overwritten within 90 days" right? It's based on
    `.github/workflows/backup.yml` keeping artifacts 90 days.
  - Which contact email to show. Set `NEXT_PUBLIC_SUPPORT_EMAIL` in Vercel.
    **Do not hard-code the user's personal email without asking.**

### 4.3 Create the upload key [USER runs it; Claude gives the commands]
The user must run this themselves (the password prompt is interactive). They can
use `! <command>` in Claude Code. It needs a JDK, and the system JDK 25 is fine
for `keytool`.
```bash
cd android
keytool -genkeypair -v -keystore android.keystore -alias spendwise \
  -keyalg RSA -keysize 2048 -validity 10000
cp keystore.properties.example keystore.properties   # user fills in the passwords
keytool -list -v -keystore android.keystore -alias spendwise | grep SHA256
```
- [ ] Keystore created.
- [ ] **User has backed up `android.keystore` and both passwords** somewhere
      safe, such as a password manager. Losing them means no more updates
      (Play App Signing can reset an upload key, but only through a support
      request).
- [ ] Upload-key SHA-256 fingerprint noted. It isn't secret, so it's fine to
      record here: `UPLOAD_KEY_SHA256 = ______________________`

### 4.4 Add GitHub Actions secrets [USER]
Repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | output of `base64 -w0 android/android.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `spendwise` |
| `ANDROID_KEY_PASSWORD` | key password (often the same as the keystore password) |

The user can also set them with `gh secret set NAME < file`. Claude must not
read or echo the secret values.
- [ ] All 4 secrets added.

### 4.5 Set Vercel environment variables [USER, or Claude via the Vercel MCP if the user asks]
Production environment:
- [ ] `ANDROID_SHA256_CERT_FINGERPRINTS` = the upload-key fingerprint from 4.3
      (colon format, e.g. `AB:CD:...`).
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set. **Required**: without it,
      Settings → Delete account returns "Account deletion isn't enabled",
      and Play requires in-app account deletion for apps with sign-in (see
      `src/app/actions/account.actions.ts`).
- [ ] `NEXT_PUBLIC_SUPPORT_EMAIL` (optional, see 4.2).
- [ ] Redeploy, then confirm `assetlinks.json` lists the fingerprint and that
      Google's checker returns the statement:
      `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://spendwiseshon.vercel.app&relation=delegate_permission/common.handle_all_urls`

### 4.6 Build the first release [CLAUDE can trigger; USER downloads]
- [ ] Run the workflow: `gh workflow run "Android release build"` (or the
      Actions tab, or `git tag android-v1.0.0 && git push origin android-v1.0.0`).
      Watch it with `gh run watch`. If it fails, read the logs with
      `gh run view --log-failed` and fix it.
- [ ] Download the artifact: `gh run download <run-id>` gives `app-release.aab`
      and `app-release.apk`.
- [ ] Optional: sideload the APK onto a phone (`adb install app-release.apk`,
      or copy it over). Check: it opens full screen with **no URL bar**, Google
      sign-in works, email login works, the back button behaves, and the
      launcher shortcuts work.

### 4.7 Google Play Console [USER; Claude helps with wording and answers]
- [ ] Create a developer account at https://play.google.com/console (US$25
      one-time, identity verification).
- [ ] Create the app: name **SpendWise**, type App, Free, default language
      English.
- [ ] **Store listing**:
  - Short description (≤80 characters), e.g. "Track daily expenses, income,
    budgets and money lent or borrowed."
  - Full description (≤4000 characters). Claude can draft it from the
    features.
  - App icon: `android/store_icon.png` (512×512).
  - Feature graphic: 1024×500 PNG/JPG. **Doesn't exist yet**; it needs
    creating.
  - Phone screenshots: at least 2, recommended 4 to 8, at 1080×1920 or
    similar. **Don't exist yet.** Claude can take them with Playwright at a
    phone viewport against the live site, but needs a test account with
    realistic, non-personal data.
  - Category: Finance. Contact email: the user's choice.
- [ ] **App content** section:
  - Privacy policy URL: `https://spendwiseshon.vercel.app/privacy`
  - App access: login required, so provide test credentials for the reviewer
    (a demo account with no real personal data).
  - Ads: No.
  - Content rating questionnaire: no violence etc., so expect "Everyone".
  - Target audience: 18+ (avoids the Families policy).
  - Data safety:
    - Collected: email address and name (Account management; required);
      financial info that the user enters (App functionality; required).
    - Encrypted in transit: Yes. Users can request deletion: Yes.
    - Shared: No, because service providers processing data on your behalf
      don't count as "sharing". If the Gemini assistant is enabled, list
      financial info as processed by a service provider, per the current form.
    - Account deletion URL: `https://spendwiseshon.vercel.app/privacy#delete-account`
  - Financial features declaration: "personal budgeting / expense tracking",
    with no loans, payments, banking or crypto.
  - Government app: No. News app: No. Health: No.
- [ ] **App signing**: keep Play App Signing (the default). Upload the `.aab`.
- [ ] **Add Play's signing key to assetlinks (critical).** Play re-signs
      the app with its own key. In Test and release → Setup → App signing,
      copy the **App signing key certificate** SHA-256. In Vercel, set
      `ANDROID_SHA256_CERT_FINGERPRINTS=<PLAY_KEY_SHA256>,<UPLOAD_KEY_SHA256>`
      and redeploy. If you skip this, the Play-installed app shows a URL bar.
      `PLAY_SIGNING_KEY_SHA256 = ______________________`
- [ ] **Testing tracks**:
  - Internal testing first (up to 100 testers, instant). Install from Play and
    confirm there's no URL bar.
  - **New personal developer accounts must run a closed test with at least 12
    testers opted in for 14 continuous days** before production access can be
    requested. Plan for this; it can't be skipped.
- [ ] Apply for production, then roll out.

### 4.8 After launch: releasing updates
- Web changes: just deploy to Vercel. No Play upload.
- Android shell changes:
  1. Bump `appVersionCode` (+1, must always increase) and `appVersionName` in
     `android/twa-manifest.json`, **and** `versionCode` and `versionName` in
     `android/app/build.gradle`. Both must match.
  2. To pick up web-manifest changes (icons, colours, shortcuts), use
     `cd android && npx @bubblewrap/cli update --manifest=./twa-manifest.json`.
     Afterwards, check that the signing block in `app/build.gradle` and
     `mavenCentral()` in `build.gradle` survived. Bubblewrap regenerates
     those files.
  3. Build via the workflow and upload to Play.
- Google raises the required `targetSdkVersion` every year (around August).
  When Play Console warns, bump `targetSdkVersion` and `compileSdkVersion` in
  `app/build.gradle`, and the SDK in CI if needed.

---

## Part 5: Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| URL bar shows at the top of the app | Fingerprint mismatch. For Play installs, the **Play signing key** fingerprint must be in `ANDROID_SHA256_CERT_FINGERPRINTS`; for sideloaded builds, the **upload key**. Check with the Google checker URL in 4.5. Clear Chrome's data or reinstall the app after fixing, because verification is cached. |
| `assetlinks.json` redirects or returns HTML | Middleware or redirect interference. `src/middleware.ts` must keep `\\.well-known/` in its exclusion list. |
| CI: "ANDROID_KEYSTORE_BASE64 secret is not set" | Add the secrets (4.4). |
| CI: "keystore was tampered with, or password was incorrect" | Wrong `ANDROID_KEYSTORE_PASSWORD`, or the base64 got wrapped. Use `base64 -w0`. |
| Play rejects: "version code already used" | Bump versionCode in both files (4.8). |
| Play rejects: target SDK too low | Bump targetSdk (4.8). |
| Delete account fails in the app | `SUPABASE_SERVICE_ROLE_KEY` is missing in Vercel. |
| Moving to a custom domain | Change `host`, `iconUrl`, `maskableIconUrl`, `webManifestUrl` and `fullScopeUrl` in `twa-manifest.json`, and `hostName` in `app/build.gradle`. Serve assetlinks on the new domain, then ship a new build with a higher versionCode. |

---

## Part 6: Progress log

Append a dated line whenever a step completes.

- 2026-12-07: TWA project generated, signing, assetlinks route, privacy page and
  CI workflow added. Test-key release build verified locally. Nothing committed
  yet. Next: step 4.1.
