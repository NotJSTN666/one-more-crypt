# One More Crypt for Android

A single full-screen WebView that plays https://onemorecrypt.com, so every update to the site
reaches the app at once. Package `com.onemorecrypt.app`.

Build (JDK 17 and an Android SDK with platform 35):

    echo "sdk.dir=/path/to/android-sdk" > local.properties
    ./gradlew bundleRelease assembleRelease

Then sign `app/build/outputs/bundle/release/app-release.aab` with the upload key (kept out of
this repo) using `jarsigner`, and the APK with `zipalign` + `apksigner`. Raise `versionCode`
and `versionName` in app/build.gradle (and BuildConfigVersion.java) for every upload.

## Reminders

A WebView can't receive web notifications, so the app keeps the Daily's reminders itself: 8 AM when
a new crypt is open and 7 PM if it hasn't been played (`Reminders.java`, alarms on the phone, no
server). The game turns them on through `window.OMCApp` (`GameBridge.java`, `src/app-reminders.ts`),
which only versions from 1.1.0 have; older ones never see the pop-up. Tests, on Android 7 to 15:

    ./gradlew testReleaseUnitTest
