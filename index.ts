import { registerRootComponent } from 'expo';

import App from './App';
import { initCrashlytics } from './src/firebase/crashlytics';
import {
  registerBackgroundMessageHandler,
  registerNotifeeBackgroundHandler,
} from './src/firebase/notifications';

// Firebase and notification handlers must be registered before the app component mounts.
// Background handler takes care of remote call requests and displaying data messages
// in the mobile's notification bar; the Notifee handler takes taps on those notifications.
try {
  void initCrashlytics();
  registerBackgroundMessageHandler();
  registerNotifeeBackgroundHandler();
} catch (error) {
  console.warn('[Firebase] Pre-mount initialization failed:', error);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
