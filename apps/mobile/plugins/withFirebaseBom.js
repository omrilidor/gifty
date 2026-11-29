// Pins the Firebase Android libraries (BoM) that React Native Firebase uses.
// BoM 35.x (firebase-auth 25) is compiled with Kotlin 2.4, but React Native 0.88 builds with
// Kotlin 2.2, which can't read it ("Module was compiled with an incompatible version of Kotlin").
// 34.19.0 is the last BoM before that. Remove this once React Native moves to Kotlin ≥ 2.3.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// gifty: firebase-bom';

module.exports = function withFirebaseBom(config, bom = '34.19.0') {
  return withProjectBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (!contents.includes(MARKER)) {
      cfg.modResults.contents =
        contents +
        `\n${MARKER}\nproject.ext {\n  set('react-native', [versions: [firebase: [bom: "${bom}"]]])\n}\n`;
    }
    return cfg;
  });
};
