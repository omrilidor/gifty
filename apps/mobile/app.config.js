// Adds the Firebase settings on top of app.json.
// google-services.json is private (git-ignored): download it from the Firebase console into this
// folder. Without it the app still builds and runs, but sign-in and sharing are turned off.
const fs = require('fs');
const path = require('path');

const GOOGLE_SERVICES = './google-services.json';

/** The "web" OAuth client in google-services.json; Google sign-in needs its ID to get a Firebase token. */
function webClientId(file) {
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const client of json.client ?? []) {
      const web = (client.oauth_client ?? []).find((o) => o.client_type === 3);
      if (web) return web.client_id;
    }
  } catch {
    // Missing or unreadable: sign-in stays off.
  }
  return undefined;
}

module.exports = ({ config }) => {
  const file = path.join(__dirname, GOOGLE_SERVICES);
  const hasFirebase = fs.existsSync(file);
  const firebasePlugins = ['@react-native-firebase/app', '@react-native-firebase/auth', '@react-native-google-signin/google-signin'];
  return {
    ...config,
    android: {
      ...config.android,
      ...(hasFirebase ? { googleServicesFile: GOOGLE_SERVICES } : {}),
    },
    plugins: [
      ...(hasFirebase ? [...config.plugins, './plugins/withFirebaseBom'] : config.plugins.filter((p) => !firebasePlugins.includes(p))),
      './plugins/withNewerCmake',
      './plugins/withReleaseSigning',
    ],
    extra: {
      ...config.extra,
      googleWebClientId: hasFirebase ? webClientId(file) : undefined,
    },
  };
};
