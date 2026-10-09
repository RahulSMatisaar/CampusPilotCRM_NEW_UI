import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Provider } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { store } from '../store';
import RootNavigator from '../navigation/RootNavigator';
import { navigationRef, navigate } from '../navigation/navigationService';
import { phoneCallService } from '../modules/calling/services/phoneCallService';
import { recordingDetector } from '../modules/calling/services/recordingDetector';
import { dialerService } from '../modules/calling/services/dialerService';
import { ENV } from '../../config/env';
import { showToast } from '../components/Toast';
import { initNotifications } from '../firebase/notifications';
import { setCrashlyticsUser } from '../firebase/crashlytics';

// Shared by the call overlay and push notification taps. Notifications
// deep-link by sending the same fields in their `data` payload,
// e.g. { action: 'LeadDetails', leadId: '123' }.
const handleOverlayAction = (event: any) => {
  if (!event?.action) return;
  console.log('[App] Handling navigation action:', event);

  switch (event.action) {
    case 'AddLead':
      navigate('AddLead', {
        phone: event.phone || '',
        name: event.name || '',
        email: event.email || '',
      });
      break;

    case 'LeadDetails':
      navigate('LeadDetails', {
        leadId: event.leadId || '',
        initialTab: event.initialTab || 'details',
      });
      break;

    case 'EditLead':
      navigate('EditLead', {
        leadId: event.leadId || '',
      });
      break;

    case 'Activities':
      navigate('Main', {
        screen: 'Home',
        params: {
          screen: 'Activities',
        },
      });
      break;

    case 'WhatsAppSend':
      navigate('WhatsAppSend', {
        leadId: event.leadId || '',
      });
      break;

    default:
      break;
  }
};

function FirebaseMonitor() {
  useEffect(() => {
    const unsubscribeNotifications = initNotifications({
      onToken: token => {
        // TODO: send the token to the backend once a device-registration
        // endpoint exists, so the server can target this device.
        console.log('[FCM] Token:', token);
      },
      onForegroundMessage: message => {
        // FCM does not display notifications while the app is in the foreground
        const title = message.notification?.title;
        const body = message.notification?.body;
        const text = [title, body].filter(Boolean).join(': ');
        if (text) showToast(text);
      },
      onNotificationOpened: message => {
        handleOverlayAction(message.data);
      },
    });

    // Tag crash reports with the signed-in user
    let currentUser = store.getState().auth.user;
    void setCrashlyticsUser(currentUser);
    const unsubscribeStore = store.subscribe(() => {
      const nextUser = store.getState().auth.user;
      if (nextUser !== currentUser) {
        currentUser = nextUser;
        void setCrashlyticsUser(nextUser);
      }
    });

    return () => {
      unsubscribeNotifications();
      unsubscribeStore();
    };
  }, []);

  return null;
}

function PhoneCallMonitor() {
  useEffect(() => {
    const initialize = async () => {
      try {
        await phoneCallService.initialize();
        await recordingDetector.start();

        // Sync initial auth token if present
        const initialToken = store.getState().auth.accessToken;
        if (initialToken) {
          await dialerService.syncAuthCredentials(
            initialToken,
            ENV.LEAD_API_URL,
          );
        }

        // Check if opened via overlay intent on launch
        const pendingAction = await dialerService.getPendingOverlayAction();
        if (pendingAction) {
          handleOverlayAction(pendingAction);
        }
      } catch (error) {
        console.warn('[App] Failed to initialize calling monitor:', error);
      }
    };

    void initialize();

    // Subscribe to overlay navigation events (e.g. from background intent)
    const unsubscribeOverlay =
      dialerService.subscribeOverlayNavigate(handleOverlayAction);

    // Keep auth credentials in sync with native overlay service
    let currentToken = store.getState().auth.accessToken;
    const unsubscribeStore = store.subscribe(() => {
      const nextToken = store.getState().auth.accessToken;
      if (nextToken && nextToken !== currentToken) {
        currentToken = nextToken;
        void dialerService.syncAuthCredentials(
          nextToken,
          ENV.LEAD_API_URL,
        );
      }
    });

    return () => {
      unsubscribeOverlay();
      unsubscribeStore();
      recordingDetector.stop();
      void phoneCallService.dispose();
    };
  }, []);

  return null;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <PhoneCallMonitor />
        <FirebaseMonitor />

        <NavigationContainer ref={navigationRef}>
          <View
            style={{
              flex: 1,
              backgroundColor: '#596AF0',
            }}
          >
            <StatusBar style="light" />

            <RootNavigator />
          </View>
        </NavigationContainer>
      </Provider>
    </SafeAreaProvider>
  );
}