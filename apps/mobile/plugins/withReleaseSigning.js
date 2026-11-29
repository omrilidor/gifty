// Signs release builds with Gifty's own key instead of React Native's public debug key.
// The key and its password never live in this repo: they come from Gradle properties, normally in
// ~/.gradle/gradle.properties:
//   GIFTY_RELEASE_STORE_FILE=C:/path/to/gifty-release.jks
//   GIFTY_RELEASE_STORE_PASSWORD=...
//   GIFTY_RELEASE_KEY_ALIAS=gifty
//   GIFTY_RELEASE_KEY_PASSWORD=...
// Without them, release builds fall back to the debug key (fine for local testing only).
// Google sign-in needs this key's SHA-1 registered in Firebase.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// gifty: release signing';

const SIGNING = `
        release {
            ${MARKER}
            if (findProperty('GIFTY_RELEASE_STORE_FILE')) {
                storeFile file(findProperty('GIFTY_RELEASE_STORE_FILE'))
                storePassword findProperty('GIFTY_RELEASE_STORE_PASSWORD')
                keyAlias findProperty('GIFTY_RELEASE_KEY_ALIAS')
                keyPassword findProperty('GIFTY_RELEASE_KEY_PASSWORD')
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let s = cfg.modResults.contents;
    if (s.includes(MARKER)) return cfg;
    // Add a "release" signing config next to the template's "debug" one…
    const anchor = /signingConfigs\s*\{\s*\n(\s*debug\s*\{[^}]*\})/;
    if (!anchor.test(s)) throw new Error('withReleaseSigning: signingConfigs block not found in app/build.gradle');
    s = s.replace(anchor, (m) => m + SIGNING);
    // …and use it for release builds when the key is configured.
    const releaseType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!releaseType.test(s)) throw new Error('withReleaseSigning: release build type not found in app/build.gradle');
    s = s.replace(
      releaseType,
      "$1signingConfig findProperty('GIFTY_RELEASE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    cfg.modResults.contents = s;
    return cfg;
  });
};
