// Adds the Firebase and EAS Update settings on top of app.json.
// google-services.json is private (git-ignored): download it from the Firebase console into this
// folder. Without it the app still builds and runs, but sign-in and sharing are turned off.
// expo-project.json is private too (git-ignored): {"projectId": "<EAS project ID>", "owner": "<expo account>"}. Without it the
// build has over-the-air updates turned off. See docs/OTA_UPDATES.md.
const fs = require('fs');
const path = require('path');

const GOOGLE_SERVICES = './google-services.json';
const EXPO_PROJECT = './expo-project.json';
/** Builds made with gradle (not EAS Build) say which EAS Update channel they follow with this header. */
const UPDATE_CHANNEL = 'production';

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

/**
 * expo-project.json: {"projectId": "...", "owner": "..."}. owner = the expo.dev account that owns the
 * project (needed by eas-cli when it is a team/organization, not the logged-in user's own account).
 */
function easProject(file) {
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    const projectId = typeof json.projectId === 'string' && json.projectId ? json.projectId : undefined;
    const owner = typeof json.owner === 'string' && json.owner ? json.owner : undefined;
    return { projectId, owner };
  } catch {
    return {};
  }
}

module.exports = ({ config }) => {
  const file = path.join(__dirname, GOOGLE_SERVICES);
  const hasFirebase = fs.existsSync(file);
  const { projectId, owner } = easProject(path.join(__dirname, EXPO_PROJECT));
  const firebasePlugins = ['@react-native-firebase/app', '@react-native-firebase/auth', '@react-native-google-signin/google-signin'];
  return {
    ...config,
    ...(projectId && owner ? { owner } : {}),
    // Updates only reach builds with the same native code; the fingerprint changes when it does.
    runtimeVersion: { policy: 'fingerprint' },
    updates: projectId
      ? {
          enabled: true,
          url: `https://u.expo.dev/${projectId}`,
          checkAutomatically: 'ON_LOAD',
          // Start right away with what's installed; a new version downloads in the background.
          fallbackToCacheTimeout: 0,
          requestHeaders: { 'expo-channel-name': UPDATE_CHANNEL },
        }
      : { enabled: false },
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
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}),
    },
  };
};
