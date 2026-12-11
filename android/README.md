**Current APK: Jet Duel 3.8 (build 29, package `com.jetduel.app`).** It was built with Android Studio/Gradle in a separate session; the wrapper source in this folder is the older 2.8 build (`com.mcenderry.jetduel`). Installing 3.8 adds a separate app rather than replacing 2.8.

# Jet Duel for Android

**Download:** [JetDuel.apk](JetDuel.apk) (version 2.8). Open it on your phone and allow installing from unknown sources when Android asks.

The app is a small WebView wrapper around the game in this repo. Everything is bundled inside it, so it plays offline. It also:
- runs full screen in landscape and keeps the screen on,
- asks for the display's fastest refresh rate (120 Hz where available),
- gives the game vibration with variable strength (`window.Native.vibrate`).

## Building it yourself
The APK was built with the Ubuntu Android packages (`android-sdk-platform-23 aapt apksigner dalvik-exchange zipalign`) and JDK 17:

1. Copy `index.html`, `game.js`, `models/` and `tex/` into `assets/www/` (plus `snd/` if you have the engine sound files).
2. `aapt package -f -m -J gen -M AndroidManifest.xml -S res -I android.jar`
3. `javac --release 8 -classpath android.jar -d cls gen/com/mcenderry/jetduel/R.java src/com/mcenderry/jetduel/MainActivity.java`
4. `dalvik-exchange --dex --output=classes.dex cls`
5. `aapt package -f -M AndroidManifest.xml -S res -I android.jar -A assets -0 glb -0 mp3 -0 png -0 jpg -0 wav -F unsigned.apk`, then `aapt add unsigned.apk classes.dex`
6. `zipalign -p 4 unsigned.apk aligned.apk`, then sign with your own keystore using `apksigner sign`.

The signing key is not in this repo. Updates must be signed with the same key to install over an earlier version.
