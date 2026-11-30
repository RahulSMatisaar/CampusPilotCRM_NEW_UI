import { registerRootComponent } from 'expo';

import App from './App';
import { initializeMixpanel } from './src/analytics/mixpanelAnalytics';
import { initCrashlytics } from './src/firebase/crashlytics';
import { installPulseErrorHandler } from './src/monitoring/pulse';
import {
  createDefaultNotificationChannel,
  registerBackgroundMessageHandler,
  registerNotifeeBackgroundHandler,
} from './src/firebase/notifications';

// Release builds: drop console.log/info/debug. Many call sites log API payloads, phone numbers and
// tokens, and logcat is readable over adb. console.warn/error are kept for diagnosing field issues.
if (!__DEV__) {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
}

// Firebase and notification handlers must be registered before the app component mounts.
// Background handler takes care of remote call requests and displaying data messages
// in the mobile's notification bar; the Notifee handler takes taps on those notifications.
try {
  void initCrashlytics();
  void initializeMixpanel();
  // Uncaught JavaScript errors to Matisaar Pulse too (then on to Crashlytics' / React Native's handler).
  installPulseErrorHandler();
  void createDefaultNotificationChannel();
  registerBackgroundMessageHandler();
  registerNotifeeBackgroundHandler();
} catch (error) {
  console.warn('[Firebase] Pre-mount initialization failed:', error);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
