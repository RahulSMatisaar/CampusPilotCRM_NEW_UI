import { registerRootComponent } from 'expo';

import App from './App';
import { initCrashlytics } from './src/firebase/crashlytics';
import { registerBackgroundMessageHandler } from './src/firebase/notifications';

// Firebase handlers must be registered before the app component mounts
void initCrashlytics();
registerBackgroundMessageHandler();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
