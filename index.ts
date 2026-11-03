import { registerRootComponent } from 'expo';

import App from './App';
import { initCrashlytics } from './src/firebase/crashlytics';
import { registerBackgroundMessageHandler } from './src/firebase/notifications';

import notifee from '@notifee/react-native';

// Firebase and notification handlers must be registered before the app component mounts.
// Background handler takes care of remote call requests and displaying data messages
// in the mobile's notification bar.
try {
  void initCrashlytics();
  registerBackgroundMessageHandler();
  notifee.onBackgroundEvent(async () => {});
} catch (error) {
  console.warn('[Firebase] Pre-mount initialization failed:', error);
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
