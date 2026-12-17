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
 *   iOS (environment-aware build-phase selection, preferred):
 *     firebase/ios/GoogleService-Info-Testing.plist
 *     firebase/ios/GoogleService-Info-Production.plist
 *     (selected at Xcode build time into the app bundle as GoogleService-Info.plist via
 *      [Firebase] Select GoogleService-Info.plist without statically bundling both plists)
 *   iOS (single-file override / legacy fallback):
 *     options.ios, GOOGLE_SERVICES_PLIST env var, ./firebase/ios/GoogleService-Info.plist,
 *     or ./GoogleService-Info.plist
 */
const fs = require('fs');
const path = require('path');
const {
  IOSConfig,
  WarningAggregator,
  withAppDelegate,
  withDangerousMod,
  withPodfile,
  withPlugins,
  withProjectBuildGradle,
  withXcodeProject,
} = require('expo/config-plugins');

// The RNFB plugin modules are compiled ES modules (exports.default).
const interop = (mod) => mod.default || mod;
const {
  withBuildscriptDependency: withAndroidFirebaseBuildscript,
  withApplyGoogleServicesPlugin,
  withCopyAndroidGoogleServices,
} = require('@react-native-firebase/app/plugin/build/android');
const {
  modifyObjcAppDelegate,
} = require('@react-native-firebase/app/plugin/build/ios/appDelegate');
const withFirebaseMessaging = interop(require('@react-native-firebase/messaging/app.plugin.js'));
const withFirebaseCrashlytics = interop(require('@react-native-firebase/crashlytics/app.plugin.js'));

const FIREBASE_BOM_VERSION = '33.16.0';

const DEFAULT_ANDROID_FLAVOR_FILES = {
  staging: './firebase/android/google-services-testing.json',
  production: './firebase/android/google-services-production.json',
};

const DEFAULT_IOS_ENV_FILES = {
  testing: './firebase/ios/GoogleService-Info-Testing.plist',
  production: './firebase/ios/GoogleService-Info-Production.plist',
};

const DEFAULT_IOS_LEGACY_CANDIDATES = [
  './firebase/ios/GoogleService-Info.plist',
  './GoogleService-Info.plist',
];

const IOS_FIREBASE_PHASE_NAME = '[Firebase] Select GoogleService-Info.plist';
const IOS_RNFB_CRASHLYTICS_PHASE_NAME = '[CP-User] [RNFB] Crashlytics Configuration';
const IOS_BUNDLE_GOOGLE_PLIST_PATH =
  '$(BUILT_PRODUCTS_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)/GoogleService-Info.plist';

const buildIosFirebasePlistScript = (options = {}) => {
  const configuredPlist = options.ios ? String(options.ios).replace(/"/g, '') : '';
  const configuredOverrideBlock = configuredPlist
    ? [
        `elif [ -n "${configuredPlist}" ]; then`,
        `  case "${configuredPlist}" in`,
        `    /*) PLIST_SRC="${configuredPlist}" ;;`,
        `    *) PLIST_SRC="$PROJECT_ROOT/${configuredPlist}" ;;`,
        `  esac`,
      ].join('\n')
    : '';

  const lines = [
    'if [ -f "$PROJECT_DIR/.xcode.env" ]; then',
    '  . "$PROJECT_DIR/.xcode.env"',
    'fi',
    'if [ -f "$PROJECT_DIR/.xcode.env.local" ]; then',
    '  . "$PROJECT_DIR/.xcode.env.local"',
    'fi',
    '',
    'set -e',
    '',
    'PROJECT_ROOT="$PROJECT_DIR/.."',
    'PLIST_SRC=""',
    '',
    'if [ -n "${GOOGLE_SERVICES_PLIST:-}" ]; then',
    '  case "$GOOGLE_SERVICES_PLIST" in',
    '    /*) PLIST_SRC="$GOOGLE_SERVICES_PLIST" ;;',
    '    *) PLIST_SRC="$PROJECT_ROOT/$GOOGLE_SERVICES_PLIST" ;;',
    '  esac',
  ];

  if (configuredOverrideBlock) {
    lines.push(configuredOverrideBlock);
  }

  lines.push(
    'elif [ -n "${EXPO_PUBLIC_APP_ENV:-}" ]; then',
    '  APP_ENV_LOWER="$(printf \'%s\' "$EXPO_PUBLIC_APP_ENV" | tr \'[:upper:]\' \'[:lower:]\')"',
    '  case "$APP_ENV_LOWER" in',
    '    production)',
    '      PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info-Production.plist"',
    '      ;;',
    '    development|staging|testing)',
    '      PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info-Testing.plist"',
    '      ;;',
    '    *)',
    '      echo "error: [Firebase] Unsupported EXPO_PUBLIC_APP_ENV=\'$EXPO_PUBLIC_APP_ENV\'. Expected production, staging, development, or testing." >&2',
    '      exit 1',
    '      ;;',
    '  esac',
    'elif [ -n "${CONFIGURATION:-}" ]; then',
    '  case "$CONFIGURATION" in',
    '    *Release*)',
    '      PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info-Production.plist"',
    '      ;;',
    '    *)',
    '      PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info-Testing.plist"',
    '      ;;',
    '  esac',
    '  if [ ! -f "$PLIST_SRC" ] && [ ! -f "$PROJECT_ROOT/firebase/ios/GoogleService-Info-Production.plist" ] && [ ! -f "$PROJECT_ROOT/firebase/ios/GoogleService-Info-Testing.plist" ]; then',
    '    if [ -f "$PROJECT_ROOT/firebase/ios/GoogleService-Info.plist" ]; then',
    '      PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info.plist"',
    '    elif [ -f "$PROJECT_ROOT/GoogleService-Info.plist" ]; then',
    '      PLIST_SRC="$PROJECT_ROOT/GoogleService-Info.plist"',
    '    fi',
    '  fi',
    'else',
    '  if [ -f "$PROJECT_ROOT/firebase/ios/GoogleService-Info.plist" ]; then',
    '    PLIST_SRC="$PROJECT_ROOT/firebase/ios/GoogleService-Info.plist"',
    '  elif [ -f "$PROJECT_ROOT/GoogleService-Info.plist" ]; then',
    '    PLIST_SRC="$PROJECT_ROOT/GoogleService-Info.plist"',
    '  fi',
    'fi',
    '',
    'if [ -z "$PLIST_SRC" ] || [ ! -f "$PLIST_SRC" ]; then',
    '  echo "error: [Firebase] GoogleService-Info.plist not found at \'${PLIST_SRC:-<unresolved>}\' (EXPO_PUBLIC_APP_ENV=\'${EXPO_PUBLIC_APP_ENV:-}\', CONFIGURATION=\'${CONFIGURATION:-}\')." >&2',
    '  exit 1',
    'fi',
    '',
    'if [ -z "${BUILT_PRODUCTS_DIR:-}" ] || [ -z "${UNLOCALIZED_RESOURCES_FOLDER_PATH:-}" ]; then',
    '  echo "error: [Firebase] BUILT_PRODUCTS_DIR or UNLOCALIZED_RESOURCES_FOLDER_PATH is not set." >&2',
    '  exit 1',
    'fi',
    '',
    'TARGET_DEST_DIR="${TARGET_BUILD_DIR:-$BUILT_PRODUCTS_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}"',
    'BUILT_DEST_DIR="${BUILT_PRODUCTS_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}"',
    'mkdir -p "$TARGET_DEST_DIR"',
    'rm -f "$TARGET_DEST_DIR"/GoogleService-Info*.plist',
    'cp -f "$PLIST_SRC" "$TARGET_DEST_DIR/GoogleService-Info.plist"',
    'TARGET_REAL_DIR="$(cd "$TARGET_DEST_DIR" && pwd -P)"',
    'mkdir -p "$BUILT_DEST_DIR"',
    'BUILT_REAL_DIR="$(cd "$BUILT_DEST_DIR" && pwd -P)"',
    'if [ "$BUILT_REAL_DIR" != "$TARGET_REAL_DIR" ]; then',
    '  rm -f "$BUILT_DEST_DIR"/GoogleService-Info*.plist',
    '  cp -f "$PLIST_SRC" "$BUILT_DEST_DIR/GoogleService-Info.plist"',
    'fi',
    'echo "info: [Firebase] Selected $(basename "$PLIST_SRC") -> $TARGET_DEST_DIR/GoogleService-Info.plist"',
  );

  return lines.join('\n') + '\n';
};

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

const unquotePbxValue = (value) =>
  typeof value === 'string' ? value.replace(/^"(.*)"$/, '$1') : '';

const removeStaleGoogleServicePlistReferences = (project) => {
  const objects = project.hash?.project?.objects || {};
  const fileRefs = objects.PBXFileReference || {};
  const staleFileRefIds = new Set();

  for (const key of Object.keys(fileRefs)) {
    if (key.endsWith('_comment')) continue;
    const entry = fileRefs[key];
    if (!entry || typeof entry !== 'object') continue;
    const refPath = unquotePbxValue(entry.path);
    const refName = unquotePbxValue(entry.name);
    if (
      path.posix.basename(refPath) === 'GoogleService-Info.plist' ||
      path.posix.basename(refName) === 'GoogleService-Info.plist'
    ) {
      staleFileRefIds.add(key);
      delete fileRefs[key];
      delete fileRefs[`${key}_comment`];
    }
  }

  if (staleFileRefIds.size > 0) {
    const groups = objects.PBXGroup || {};
    for (const key of Object.keys(groups)) {
      if (key.endsWith('_comment')) continue;
      const group = groups[key];
      if (Array.isArray(group?.children)) {
        group.children = group.children.filter((child) => !staleFileRefIds.has(child?.value));
      }
    }
  }

  const buildFiles = objects.PBXBuildFile || {};
  const staleBuildFileIds = new Set();
  for (const key of Object.keys(buildFiles)) {
    if (key.endsWith('_comment')) continue;
    const entry = buildFiles[key];
    if (!entry || typeof entry !== 'object') continue;
    const comment = buildFiles[`${key}_comment`] || '';
    if (
      staleFileRefIds.has(entry.fileRef) ||
      String(comment).startsWith('GoogleService-Info.plist in ')
    ) {
      staleBuildFileIds.add(key);
      delete buildFiles[key];
      delete buildFiles[`${key}_comment`];
    }
  }

  const resourcesPhases = objects.PBXResourcesBuildPhase || {};
  for (const key of Object.keys(resourcesPhases)) {
    if (key.endsWith('_comment')) continue;
    const phase = resourcesPhases[key];
    if (Array.isArray(phase?.files)) {
      phase.files = phase.files.filter(
        (file) =>
          !staleBuildFileIds.has(file?.value) &&
          !String(file?.comment || '').startsWith('GoogleService-Info.plist in '),
      );
    }
  }
};

const SWIFT_FIREBASE_IMPORT = 'import FirebaseCore';
const SWIFT_FIREBASE_CONFIGURE_BLOCK =
  '    if FirebaseApp.app() == nil {\n      FirebaseApp.configure()\n    }';

const modifySwiftAppDelegate = (contents) => {
  let updated = contents;

  if (
    !/^\s*(?:(?:internal|public|private|fileprivate|package)\s+)?import\s+FirebaseCore\b/m.test(
      updated,
    )
  ) {
    const expoImportRegex =
      /^([ \t]*(?:(?:internal|public|private|fileprivate|package)\s+)?import\s+Expo\b.*)$/m;
    const anyImportRegex =
      /^([ \t]*(?:(?:internal|public|private|fileprivate|package)\s+)?import\s+\S+.*)$/m;

    if (expoImportRegex.test(updated)) {
      updated = updated.replace(expoImportRegex, `$1\n${SWIFT_FIREBASE_IMPORT}`);
    } else if (anyImportRegex.test(updated)) {
      updated = updated.replace(anyImportRegex, `$1\n${SWIFT_FIREBASE_IMPORT}`);
    } else {
      updated = `${SWIFT_FIREBASE_IMPORT}\n${updated}`;
    }
  }

  if (!/\bFirebaseApp\.configure\s*\(\s*\)/.test(updated)) {
    const didFinishMatch =
      /func\s+application\s*\([^)]*didFinishLaunchingWithOptions[\s\S]*?\)\s*->\s*Bool\s*\{/.exec(
        updated,
      );

    if (!didFinishMatch) {
      WarningAggregator.addWarningIOS(
        'withOptionalFirebase',
        'Unable to find application(_:didFinishLaunchingWithOptions:) in AppDelegate.swift; skipping FirebaseApp.configure().',
      );
      return updated;
    }

    const bodyStart = didFinishMatch.index + didFinishMatch[0].length;
    const head = updated.slice(0, bodyStart);
    const tail = updated.slice(bodyStart);

    const iosIfGuardRegex =
      /^(#if os\(iOS\) \|\| os\(tvOS\)[ \t]*\r?\n(?:(?!#endif)[\s\S])*?factory\.startReactNative\s*\()/m;
    const startReactNativeRegex = /^([ \t]*)(factory\.startReactNative\s*\()/m;
    const returnSuperRegex = /^([ \t]*)(return\s+super\.application\s*\()/m;

    if (iosIfGuardRegex.test(tail)) {
      updated =
        head + tail.replace(iosIfGuardRegex, `${SWIFT_FIREBASE_CONFIGURE_BLOCK}\n\n$1`);
    } else if (startReactNativeRegex.test(tail)) {
      updated =
        head +
        tail.replace(
          startReactNativeRegex,
          (_match, indent, call) =>
            `${indent}if FirebaseApp.app() == nil {\n${indent}  FirebaseApp.configure()\n${indent}}\n\n${indent}${call}`,
        );
    } else if (returnSuperRegex.test(tail)) {
      updated =
        head +
        tail.replace(
          returnSuperRegex,
          (_match, indent, ret) =>
            `${indent}if FirebaseApp.app() == nil {\n${indent}  FirebaseApp.configure()\n${indent}}\n\n${indent}${ret}`,
        );
    } else {
      updated = `${head}\n${SWIFT_FIREBASE_CONFIGURE_BLOCK}${tail}`;
    }
  }

  return updated;
};

const IOS_PODFILE_FLAGS = [
  { name: 'RNFirebaseAsStaticFramework', line: '$RNFirebaseAsStaticFramework = true' },
  {
    name: 'RNFirebaseAnalyticsWithoutAdIdSupport',
    line: '$RNFirebaseAnalyticsWithoutAdIdSupport = true',
  },
];

const modifyIosPodfile = (contents) => {
  let updated = contents;
  const missingLines = [];

  for (const { name, line } of IOS_PODFILE_FLAGS) {
    const existingRegex = new RegExp(`^[ \\t]*\\$${name}\\s*=.*$`, 'm');
    if (existingRegex.test(updated)) {
      updated = updated.replace(existingRegex, line);
    } else {
      missingLines.push(line);
    }
  }

  if (missingLines.length === 0) {
    return updated;
  }

  const block = missingLines.join('\n');
  const staticFrameworkRegex = /^([ \t]*\$RNFirebaseAsStaticFramework\s*=.*)$/m;
  const prepareRegex = /^([ \t]*prepare_react_native_project![ \t]*)$/m;
  const targetRegex = /^([ \t]*target\s+['"][^'"]+['"]\s+do\b)/m;

  if (staticFrameworkRegex.test(updated) && !missingLines.some((l) => l.includes('$RNFirebaseAsStaticFramework'))) {
    updated = updated.replace(staticFrameworkRegex, `$1\n${block}`);
  } else if (prepareRegex.test(updated)) {
    updated = updated.replace(prepareRegex, `$1\n\n${block}`);
  } else if (targetRegex.test(updated)) {
    updated = updated.replace(targetRegex, `${block}\n\n$1`);
  } else {
    updated = `${block}\n\n${updated}`;
  }

  return updated;
};

const withIosFirebasePodfile = (config) =>
  withPodfile(config, (modConfig) => {
    modConfig.modResults.contents = modifyIosPodfile(modConfig.modResults.contents);
    return modConfig;
  });

const withSwiftFirebaseAppDelegate = (config) =>
  withAppDelegate(config, (modConfig) => {
    const { language, contents } = modConfig.modResults;
    if (language === 'swift') {
      modConfig.modResults.contents = modifySwiftAppDelegate(contents);
      return modConfig;
    }
    if (language === 'objc' || language === 'objcpp') {
      modConfig.modResults.contents = modifyObjcAppDelegate(contents);
      return modConfig;
    }
    WarningAggregator.addWarningIOS(
      'withOptionalFirebase',
      `Unsupported AppDelegate language "${language}"; skipping FirebaseApp.configure() injection.`,
    );
    return modConfig;
  });

const ensureIosCrashlyticsBuildSettings = (project, target) => {
  const objects = project.hash?.project?.objects || {};
  const configLists = objects.XCConfigurationList || {};
  const buildConfigs = objects.XCBuildConfiguration || {};
  const list = configLists[target?.buildConfigurationList];
  if (!list || !Array.isArray(list.buildConfigurations)) return;

  for (const ref of list.buildConfigurations) {
    const cfg = buildConfigs[ref?.value];
    if (!cfg || !cfg.buildSettings) continue;
    cfg.buildSettings.DEBUG_INFORMATION_FORMAT = '"dwarf-with-dsym"';
    cfg.buildSettings.ENABLE_USER_SCRIPT_SANDBOXING = 'NO';
  }
};

const ensureCrashlyticsPhaseInputPaths = (shellPhases) => {
  const quotedPlistInput = JSON.stringify(IOS_BUNDLE_GOOGLE_PLIST_PATH);
  const altPlistInput =
    '${BUILT_PRODUCTS_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/GoogleService-Info.plist';

  for (const key of Object.keys(shellPhases)) {
    if (key.endsWith('_comment')) continue;
    const phase = shellPhases[key];
    if (!phase || unquotePbxValue(phase.name) !== IOS_RNFB_CRASHLYTICS_PHASE_NAME) continue;

    const existing = Array.isArray(phase.inputPaths) ? phase.inputPaths : [];
    const hasPlistInput = existing.some((entry) => {
      const normalized = unquotePbxValue(entry);
      return normalized === IOS_BUNDLE_GOOGLE_PLIST_PATH || normalized === altPlistInput;
    });
    if (!hasPlistInput) {
      phase.inputPaths = [...existing, quotedPlistInput];
    }
  }
};

const withIosFirebasePlistSelection = (config, options = {}) =>
  withXcodeProject(config, (modConfig) => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const project = modConfig.modResults;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    const sourceRoot = IOSConfig.Paths.getSourceRoot(projectRoot);

    const staleDiskPlist = path.join(sourceRoot, 'GoogleService-Info.plist');
    if (fs.existsSync(staleDiskPlist)) {
      fs.rmSync(staleDiskPlist, { force: true });
    }

    removeStaleGoogleServicePlistReferences(project);

    const { uuid: targetUuid, target } = IOSConfig.XcodeUtils.getApplicationNativeTarget({
      project,
      projectName,
    });
    const shellScript = buildIosFirebasePlistScript(options);
    const objects = project.hash.project.objects;
    if (!objects.PBXShellScriptBuildPhase) {
      objects.PBXShellScriptBuildPhase = {};
    }
    const shellPhases = objects.PBXShellScriptBuildPhase;

    const matchingPhaseUuids = [];
    for (const key of Object.keys(shellPhases)) {
      if (key.endsWith('_comment')) continue;
      const phase = shellPhases[key];
      if (phase && unquotePbxValue(phase.name) === IOS_FIREBASE_PHASE_NAME) {
        matchingPhaseUuids.push(key);
      }
    }

    let phaseUuid = matchingPhaseUuids[0];
    for (const duplicateUuid of matchingPhaseUuids.slice(1)) {
      delete shellPhases[duplicateUuid];
      delete shellPhases[`${duplicateUuid}_comment`];
      if (Array.isArray(target.buildPhases)) {
        target.buildPhases = target.buildPhases.filter((bp) => bp.value !== duplicateUuid);
      }
    }

    if (phaseUuid) {
      const phase = shellPhases[phaseUuid];
      phase.isa = 'PBXShellScriptBuildPhase';
      phase.alwaysOutOfDate = 1;
      phase.buildActionMask = 2147483647;
      phase.files = phase.files || [];
      phase.inputPaths = [];
      phase.name = JSON.stringify(IOS_FIREBASE_PHASE_NAME);
      phase.outputPaths = [JSON.stringify(IOS_BUNDLE_GOOGLE_PLIST_PATH)];
      phase.runOnlyForDeploymentPostprocessing = 0;
      phase.shellPath = '/bin/sh';
      phase.shellScript = JSON.stringify(shellScript);
      shellPhases[`${phaseUuid}_comment`] = IOS_FIREBASE_PHASE_NAME;
    } else {
      const created = project.addBuildPhase(
        [],
        'PBXShellScriptBuildPhase',
        IOS_FIREBASE_PHASE_NAME,
        targetUuid,
        {
          shellPath: '/bin/sh',
          shellScript,
          inputPaths: [],
          outputPaths: [JSON.stringify(IOS_BUNDLE_GOOGLE_PLIST_PATH)],
          runOnlyForDeploymentPostprocessing: 0,
          alwaysOutOfDate: 1,
        },
      );
      phaseUuid = created.uuid;
      created.buildPhase.name = JSON.stringify(IOS_FIREBASE_PHASE_NAME);
      created.buildPhase.shellScript = JSON.stringify(shellScript);
    }

    ensureIosCrashlyticsBuildSettings(project, target);
    ensureCrashlyticsPhaseInputPaths(shellPhases);

    if (Array.isArray(target.buildPhases)) {
      const phases = target.buildPhases.filter((bp) => bp.value !== phaseUuid);
      const resourcesIndex = phases.findIndex(
        (bp) => bp.comment === 'Resources' || Boolean(objects.PBXResourcesBuildPhase?.[bp.value]),
      );
      const rnfbIndex = phases.findIndex((bp) => String(bp.comment || '').includes('[RNFB]'));

      let insertIndex = phases.length;
      if (rnfbIndex !== -1 && (resourcesIndex === -1 || rnfbIndex > resourcesIndex)) {
        insertIndex = rnfbIndex;
      } else if (resourcesIndex !== -1) {
        insertIndex = resourcesIndex + 1;
      }

      phases.splice(insertIndex, 0, {
        value: phaseUuid,
        comment: IOS_FIREBASE_PHASE_NAME,
      });
      target.buildPhases = phases;
    }

    return modConfig;
  });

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

  const explicitIosFile = resolveExistingPath(
    projectRoot,
    options.ios || process.env.GOOGLE_SERVICES_PLIST,
  );
  const testingIosFile = resolveExistingPath(
    projectRoot,
    options.iosTesting ||
      process.env.GOOGLE_SERVICES_TESTING_PLIST ||
      DEFAULT_IOS_ENV_FILES.testing,
  );
  const productionIosFile = resolveExistingPath(
    projectRoot,
    options.iosProduction ||
      process.env.GOOGLE_SERVICES_PRODUCTION_PLIST ||
      DEFAULT_IOS_ENV_FILES.production,
  );
  const legacyIosFile = firstExistingPath(projectRoot, DEFAULT_IOS_LEGACY_CANDIDATES);
  const hasIos = Boolean(explicitIosFile || testingIosFile || productionIosFile || legacyIosFile);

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
    if (config.ios?.googleServicesFile) {
      const { googleServicesFile: _removed, ...restIos } = config.ios;
      config.ios = restIos;
    }
    plugins.push(
      withSwiftFirebaseAppDelegate,
      withIosFirebasePodfile,
      (cfg) => withIosFirebasePlistSelection(cfg, options),
    );
  }

  return withPlugins(config, plugins);
}
