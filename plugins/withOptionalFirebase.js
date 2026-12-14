/**
 * Expo config plugin: enable React Native Firebase (app + messaging + crashlytics) when Firebase
 * config files are present, while supporting flavor-specific Android configurations and independent
 * iOS configuration.
 *
 * Firebase is used for push delivery (CRM notifications and the mobile call trigger: web CRM "Call" -> this
 * app), analytics, and Crashlytics crash reports. Without it, call requests still arrive over SignalR
 * while the app is open, and src/firebase/* no-ops.
 *
 *   Android (flavor-based, preferred):
 *     firebase/android/google-services-testing.json
 *     firebase/android/google-services-production.json
 *     (synced to android/app/src/{staging,production}/google-services.json without generating a
 *      conflicting root android/app/google-services.json)
 *   Android (single-file override / legacy fallback):
 *     options.android, GOOGLE_SERVICES_JSON env var, or ./google-services.json
 *
 *   iOS (independently configurable):
 *     options.ios, GOOGLE_SERVICES_PLIST env var, ./firebase/ios/GoogleService-Info-production.plist,
 *     ./firebase/ios/GoogleService-Info.plist, or ./GoogleService-Info.plist
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withPlugins, withProjectBuildGradle } = require('expo/config-plugins');

// The RNFB plugin modules are compiled ES modules (exports.default).
const interop = (mod) => mod.default || mod;
const {
  withBuildscriptDependency: withAndroidFirebaseBuildscript,
  withApplyGoogleServicesPlugin,
  withCopyAndroidGoogleServices,
} = require('@react-native-firebase/app/plugin/build/android');
const {
  withFirebaseAppDelegate,
  withIosGoogleServicesFile,
} = require('@react-native-firebase/app/plugin/build/ios');
const withFirebaseMessaging = interop(require('@react-native-firebase/messaging/app.plugin.js'));
const withFirebaseCrashlytics = interop(require('@react-native-firebase/crashlytics/app.plugin.js'));

const FIREBASE_BOM_VERSION = '33.16.0';

const DEFAULT_ANDROID_FLAVOR_FILES = {
  staging: './firebase/android/google-services-testing.json',
  production: './firebase/android/google-services-production.json',
};

const DEFAULT_IOS_CANDIDATES = [
  './firebase/ios/GoogleService-Info-production.plist',
  './firebase/ios/GoogleService-Info.plist',
  './GoogleService-Info.plist',
];

const resolveExistingPath = (projectRoot, candidate) => {
  if (!candidate) return null;
  return fs.existsSync(path.resolve(projectRoot, candidate)) ? candidate : null;
};

const firstExistingPath = (projectRoot, candidates) => {
  for (const candidate of candidates) {
    const found = resolveExistingPath(projectRoot, candidate);
    if (found) return found;
  }
  return null;
};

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

const withFlavorGoogleServicesCopy = (config, flavorFiles) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = modConfig.modRequest.platformProjectRoot;

      for (const [flavorName, relativeSource] of Object.entries(flavorFiles)) {
        if (!relativeSource) continue;
        const srcPath = path.resolve(projectRoot, relativeSource);
        if (!fs.existsSync(srcPath)) continue;

        const destPath = path.join(androidRoot, 'app', 'src', flavorName, 'google-services.json');
        await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
        await fs.promises.copyFile(srcPath, destPath);
      }

      return modConfig;
    },
  ]);

module.exports = withOptionalFirebase;

function withOptionalFirebase(config, options = {}) {
  const projectRoot = config._internal?.projectRoot || process.cwd();

  const explicitAndroidSingle = options.android || process.env.GOOGLE_SERVICES_JSON;
  const testingAndroidFile = resolveExistingPath(
    projectRoot,
    options.androidTesting ||
      process.env.GOOGLE_SERVICES_TESTING_JSON ||
      DEFAULT_ANDROID_FLAVOR_FILES.staging,
  );
  const productionAndroidFile = resolveExistingPath(
    projectRoot,
    options.androidProduction ||
      process.env.GOOGLE_SERVICES_PRODUCTION_JSON ||
      DEFAULT_ANDROID_FLAVOR_FILES.production,
  );
  const hasFlavorAndroid = Boolean(!explicitAndroidSingle && (testingAndroidFile || productionAndroidFile));
  const singleAndroidFile = hasFlavorAndroid
    ? null
    : resolveExistingPath(projectRoot, explicitAndroidSingle || './google-services.json');
  const hasAndroid = hasFlavorAndroid || Boolean(singleAndroidFile);

  const iosFile = firstExistingPath(projectRoot, [
    options.ios,
    process.env.GOOGLE_SERVICES_PLIST,
    ...DEFAULT_IOS_CANDIDATES,
  ]);
  const hasIos = Boolean(iosFile);

  if (!hasAndroid && !hasIos) {
    // Expo evaluates the config several times per command: warn once.
    if (withOptionalFirebase.warned) {
      return config;
    }
    withOptionalFirebase.warned = true;
    console.warn(
      '[withOptionalFirebase] No Android or iOS Firebase config files found: ' +
        'Firebase push is disabled for this build (call requests arrive only while the app is open).',
    );
    return config;
  }

  const plugins = [];

  if (hasAndroid) {
    plugins.push(withAndroidFirebaseBuildscript, withApplyGoogleServicesPlugin);

    if (hasFlavorAndroid) {
      // Flavor-specific files live in android/app/src/{staging,production}/google-services.json.
      // Leave expo.android.googleServicesFile unset so no conflicting single-env file is copied.
      plugins.push((cfg) =>
        withFlavorGoogleServicesCopy(cfg, {
          staging: testingAndroidFile,
          production: productionAndroidFile,
        }),
      );
    } else {
      config.android = { ...config.android, googleServicesFile: singleAndroidFile };
      plugins.push(withCopyAndroidGoogleServices);
    }

    plugins.push(withFirebaseMessaging, withFirebaseCrashlytics, withFirebaseBom16Kb);
  }

  if (hasIos) {
    config.ios = { ...config.ios, googleServicesFile: iosFile };
    plugins.push(withFirebaseAppDelegate, withIosGoogleServicesFile);
  }

  return withPlugins(config, plugins);
}
