import { registerRootComponent } from 'expo';

import App from './App';
import { pushNotificationService } from './src/modules/calling/services/pushNotificationService';
import {
  parseRemoteCallRequest,
  remoteCallService,
} from './src/modules/calling/services/remoteCallService';

// Call requests from the web CRM that arrive while the app is in the background or closed.
// Registered here, outside React, because Android runs it in a headless JS task.
pushNotificationService.registerBackgroundHandler(async data => {
  const request = parseRemoteCallRequest(data);
  if (request) {
    await remoteCallService.handleIncoming(request, 'background');
  }
});
import { initCrashlytics } from './src/firebase/crashlytics';
import { registerBackgroundMessageHandler } from './src/firebase/notifications';

import notifee from '@notifee/react-native';

// Firebase and notification handlers must be registered before the app component mounts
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
