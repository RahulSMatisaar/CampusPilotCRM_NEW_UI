/**
 * Expo config plugin: wires Google Play In-App Updates into the generated Android project.
 *
 * Re-applied on every `expo prebuild` (and EAS Build) to ensure native changes survive `--clean`:
 *   1. native/android/inappupdate/*.kt -> android/app/src/main/java/<android.package>/inappupdate/
 *   2. Registers InAppUpdatePackage in MainApplication.kt
 *   3. Adds com.google.android.play:app-update-ktx:2.1.0 to android/app/build.gradle
 */
const fs = require('fs');
const path = require('path');
const {
  withDangerousMod,
  withMainApplication,
  withAppBuildGradle,
} = require('expo/config-plugins');

const SOURCE_PACKAGE = 'com.matisaar.campuspilotcrm';
const SOURCE_DIR = path.join('native', 'android', 'inappupdate');

const getPackage = (config) => {
  const pkg = config.android?.package;
  if (!pkg) {
    throw new Error('[withInAppUpdates] app.json must set expo.android.package.');
  }
  return pkg;
};

// 1. Copy Kotlin sources
const withNativeSources = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const pkg = getPackage(modConfig);
      const projectRoot = modConfig.modRequest.projectRoot;
      const javaRoot = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkg.split('.'),
      );

      const from = path.join(projectRoot, SOURCE_DIR);
      if (!fs.existsSync(from)) {
        throw new Error(`[withInAppUpdates] Missing native sources directory: ${from}`);
      }

      const to = path.join(javaRoot, 'inappupdate');
      fs.rmSync(to, { recursive: true, force: true });
      fs.mkdirSync(to, { recursive: true });

      for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.kt'))) {
        const source = fs.readFileSync(path.join(from, file), 'utf8');
        fs.writeFileSync(path.join(to, file), source.split(SOURCE_PACKAGE).join(pkg));
      }

      return modConfig;
    },
  ]);

// 2. Register InAppUpdatePackage in MainApplication.kt
const withInAppUpdatePackage = (config) =>
  withMainApplication(config, (modConfig) => {
    const pkg = getPackage(modConfig);
    const registration = `add(${pkg}.inappupdate.InAppUpdatePackage())`;
    let contents = modConfig.modResults.contents;

    if (!contents.includes('.inappupdate.InAppUpdatePackage()')) {
      const applyAnchor = /PackageList\(this\)\.packages\.apply \{/;
      const bareAnchor = /val packages = PackageList\(this\)\.packages/;
      if (applyAnchor.test(contents)) {
        contents = contents.replace(applyAnchor, (match) => `${match}\n          ${registration}`);
      } else if (bareAnchor.test(contents)) {
        contents = contents.replace(bareAnchor, `val packages = PackageList(this).packages.apply {\n              ${registration}\n            }`);
      } else {
        throw new Error('[withInAppUpdates] Could not find PackageList(this).packages in MainApplication.');
      }
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

// 3. Inject Google Play In-App Updates dependency into app/build.gradle
const withPlayUpdateDependency = (config) =>
  withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    const dependency = '    implementation("com.google.android.play:app-update-ktx:2.1.0")';

    if (!contents.includes('com.google.android.play:app-update')) {
      const anchor = /dependencies\s*\{/;
      if (!anchor.test(contents)) {
        throw new Error('[withInAppUpdates] Could not find dependencies block in app/build.gradle.');
      }
      contents = contents.replace(anchor, (match) => `${match}\n${dependency}`);
      modConfig.modResults.contents = contents;
    }

    return modConfig;
  });

module.exports = function withInAppUpdates(config) {
  return withPlayUpdateDependency(withInAppUpdatePackage(withNativeSources(config)));
};
