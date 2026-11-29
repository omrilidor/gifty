// Windows build fix. The Android SDK's default CMake (3.22) ships Ninja 1.10, which fails with
// "Filename longer than 260 characters" on React Native's generated C++ paths, even with Windows
// long paths turned on. Newer CMake packages ship Ninja 1.12, which handles them.
// On each prebuild, point the build at the newest CMake ≥ 3.30 installed in the SDK (install one
// from Android Studio → SDK Manager → SDK Tools → CMake). Does nothing on other systems or when
// none is installed.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

function sdkDir() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
  ];
  return candidates.find((d) => d && fs.existsSync(d));
}

function newestCmake(sdk) {
  const dir = path.join(sdk, 'cmake');
  if (!fs.existsSync(dir)) return undefined;
  const parse = (v) => v.split('.').map(Number);
  const newer = (a, b) => {
    const [x, y] = [parse(a), parse(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
    return false;
  };
  const ok = fs
    .readdirSync(dir)
    .filter((v) => /^\d+\.\d+/.test(v) && !newer('3.30', v) && fs.existsSync(path.join(dir, v, 'bin', 'ninja.exe')));
  const best = ok.sort((a, b) => (newer(a, b) ? -1 : 1))[0];
  return best && path.join(dir, best);
}

module.exports = function withNewerCmake(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      if (process.platform !== 'win32') return cfg;
      const sdk = sdkDir();
      const cmake = sdk && newestCmake(sdk);
      if (!cmake) return cfg;
      const file = path.join(cfg.modRequest.platformProjectRoot, 'local.properties');
      const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('cmake.dir=')) : [];
      // Forward slashes: backslashes are escape characters in .properties files.
      if (!lines.some((l) => l.startsWith('sdk.dir='))) lines.push(`sdk.dir=${sdk.replace(/\\/g, '/')}`);
      lines.push(`cmake.dir=${cmake.replace(/\\/g, '/')}`);
      fs.writeFileSync(file, lines.join('\n') + '\n');
      return cfg;
    },
  ]);
};
