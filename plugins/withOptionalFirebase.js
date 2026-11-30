/**
 * Expo config plugin: enable React Native Firebase (app + messaging + crashlytics) only when the Firebase
 * config file is present, so `expo prebuild` and builds keep working before a Firebase project is set up.
 *
 * Firebase is used for push delivery (CRM notifications and the mobile call trigger: web CRM "Call" -> this
 * app) and for Crashlytics crash reports. Without it, call requests still arrive over SignalR while the app
 * is open, and src/firebase/* no-ops.
 *
 *   Android: put the Firebase console's google-services.json at the project root.
 *   iOS:     put GoogleService-Info.plist at the project root (and enable Push + Background Modes).
 *
 * Paths can be overridden: ["./plugins/withOptionalFirebase", { "android": "./firebase/google-services.json" }],
 * or with the GOOGLE_SERVICES_JSON / GOOGLE_SERVICES_PLIST environment variables (EAS file variables).
 */
const fs = require('fs');
const path = require('path');
const { withProjectBuildGradle } = require('expo/config-plugins');

// The RNFB plugin modules are compiled ES modules (exports.default).
const interop = (mod) => mod.default || mod;
const withFirebaseApp = interop(require('@react-native-firebase/app/app.plugin.js'));
const withFirebaseMessaging = interop(require('@react-native-firebase/messaging/app.plugin.js'));
const withFirebaseCrashlytics = interop(require('@react-native-firebase/crashlytics/app.plugin.js'));

const FIREBASE_BOM_VERSION = '33.16.0';

const withFirebaseBom16Kb = (config) =>
  withProjectBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      return modConfig;
    }
    let contents = modConfig.modResults.contents;
    if (contents.includes("set('react-native'") || contents.includes('firebase: [')) {
      return modConfig;
    }
    const block =
      `\n// Override React Native Firebase default BoM so firebase-crashlytics-ndk uses >= 19.0.2 (16 KB aligned).\n` +
      `ext {\n` +
      `  set('react-native', [\n` +
      `    versions: [\n` +
      `      firebase: [\n` +
      `        bom: '${FIREBASE_BOM_VERSION}',\n` +
      `      ],\n` +
      `    ],\n` +
      `  ])\n` +
      `}\n`;

    if (contents.includes('allprojects {')) {
      contents = contents.replace('allprojects {', `${block}\nallprojects {`);
    } else {
      contents += block;
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

module.exports = withOptionalFirebase;

function withOptionalFirebase(config, options = {}) {
  const projectRoot = config._internal?.projectRoot || process.cwd();
  // EAS builds: upload the files as EAS "file" environment variables named GOOGLE_SERVICES_JSON /
  // GOOGLE_SERVICES_PLIST instead of committing them.
  const androidFile = options.android || process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const iosFile = options.ios || process.env.GOOGLE_SERVICES_PLIST || './GoogleService-Info.plist';

  const hasAndroid = fs.existsSync(path.resolve(projectRoot, androidFile));
  const hasIos = fs.existsSync(path.resolve(projectRoot, iosFile));

  if (!hasAndroid && !hasIos) {
    // Expo evaluates the config several times per command: warn once.
    if (withOptionalFirebase.warned) {
      return config;
    }
    withOptionalFirebase.warned = true;
    console.warn(
      '[withOptionalFirebase] No google-services.json / GoogleService-Info.plist found: ' +
        'Firebase push is disabled for this build (call requests arrive only while the app is open).',
    );
    return config;
  }

  if (hasAndroid) {
    config.android = { ...config.android, googleServicesFile: androidFile };
  }
  if (hasIos) {
    config.ios = { ...config.ios, googleServicesFile: iosFile };
  }

  return withFirebaseBom16Kb(
    withFirebaseCrashlytics(withFirebaseMessaging(withFirebaseApp(config))),
  );
}
