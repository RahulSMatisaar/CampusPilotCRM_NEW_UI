import React, { useEffect, useState } from 'react';
import { View, AppState, Linking, type AppStateStatus } from 'react-native';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { store, type RootState } from '../store';
import { logout, userProfileUpdated } from '../store/slices/authSlice';
import { getUserDetailsApi } from '../api/authApi';
import {
  isJwtSessionExpired,
  isRefreshTokenExpired,
  AuthSessionManager,
} from '../services/cache/authSession';
import {
  setupAuthInterceptors,
  refreshAuthSession,
  handleSessionExpired,
} from '../api/setupAuthInterceptors';
import RootNavigator from '../navigation/RootNavigator';
import {
  navigationRef,
  navigate,
  flushPendingNavigation,
  getCurrentRouteName,
} from '../navigation/navigationService';
import { phoneCallService } from '../modules/calling/services/phoneCallService';
import { callSyncService } from '../modules/calling/services/callSyncService';
import { recordingDetector } from '../modules/calling/services/recordingDetector';
import { dialerService } from '../modules/calling/services/dialerService';
import { mobileCallingSession } from '../modules/calling/services/mobileCallingSession';
import { remoteCallService } from '../modules/calling/services/remoteCallService';
import { ENV } from '../../config/env';
import { initNotifications } from '../firebase/notifications';
import { notificationInbox } from '../modules/notifications/services/notificationInbox';
import { openDeepLink, openPushTarget } from '../modules/notifications/services/notificationLinks';
import { logCrashlytics, reportError, setCrashlyticsUser } from '../firebase/crashlytics';
import AppErrorBoundary from '../components/AppErrorBoundary';
import OverlayPermissionModal from '../modules/calling/components/OverlayPermissionModal';
import { InAppUpdateMonitor } from '../modules/inAppUpdate';
import baseApi from '../api/baseApi';
import { notePulseTouch, startPulse, trackScreen } from '../monitoring/pulse';

// Initialize global 401 interceptors to handle server-side JWT session expiration
setupAuthInterceptors();

/**
 * Monitors app state transitions (background -> active) and validates JWT session expiry.
 * Keeps users logged in continuously for 7 days via refresh token rotation, even after
 * the 15-minute access token expires.
 */
function AuthSessionWatcher() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const accessToken = useSelector(
    (state: RootState) => state.auth.accessToken,
  );
  const refreshToken = useSelector(
    (state: RootState) => state.auth.refreshToken,
  );
  const refreshTokenExpiry = useSelector(
    (state: RootState) =>
      state.auth.user?.refreshTokenExpiry ||
      (state.auth.user as any)?.RefreshTokenExpiry,
  );
  const accessTokenExpiry = useSelector(
    (state: RootState) =>
      state.auth.user?.accessTokenExpiry ||
      (state.auth.user as any)?.AccessTokenExpiry,
  );

  useEffect(() => {
    const checkSession = async () => {
      if (!isAuthenticated) return;

      const storedSession = AuthSessionManager.getStoredSession();
      const effectiveRefreshToken =
        refreshToken ||
        storedSession?.refreshToken ||
        (storedSession?.user as any)?.refreshToken ||
        (storedSession?.user as any)?.RefreshToken;

      const effectiveAccessToken = accessToken || storedSession?.accessToken;
      const savedAt = storedSession?.savedAt;

      // When the 15-minute access token has expired (or is expiring):
      if (isJwtSessionExpired(effectiveAccessToken, accessTokenExpiry)) {
        console.log('⏰ [AuthSessionWatcher] Access token expired (15m). Validating 7-day refresh token...');

        if (
          effectiveRefreshToken &&
          !isRefreshTokenExpired(effectiveRefreshToken, refreshTokenExpiry, savedAt)
        ) {
          try {
            console.log('🔄 [AuthSessionWatcher] Proactively refreshing expired access token with server...');
            await refreshAuthSession();
          } catch (error: any) {
            // If offline, radio sleeping, or server transient error: do NOT log out!
            // The session remains valid for 7 days and will retry on the next network request.
            console.warn('[AuthSessionWatcher] Proactive refresh deferred (session retained):', error?.message || error);
          }
        } else if (!effectiveRefreshToken) {
          console.log('⏰ [AuthSessionWatcher] No refresh token available. Logging out.');
          handleSessionExpired();
        } else {
          console.log('⏰ [AuthSessionWatcher] Refresh token has exceeded the 7-day lifetime. Logging out.');
          handleSessionExpired();
        }
      }

      // Hydrate user profile with registered mobile number if missing from login payload
      try {
        const currentUser = store.getState().auth.user;
        if (currentUser && !currentUser.mobileNumber) {
          const userId = currentUser.personId || currentUser.loginId || currentUser.id;
          const currentToken = store.getState().auth.accessToken || effectiveAccessToken;
          if (userId && currentToken) {
            const detailsRes = await getUserDetailsApi(userId, currentToken);
            if (detailsRes?.data?.data) {
              dispatch(userProfileUpdated(detailsRes.data.data));
            }
          }
        }
      } catch (profileErr) {
        console.warn('[AuthSessionWatcher] User profile hydration deferred:', profileErr);
      }
    };

    // Check immediately on mount
    checkSession();

    // Check on every transition to active (reopening from background)
    const handleAppStateChange = async (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkSession();
        callSyncService.retryAllPendingOrFailed();
        void phoneCallService.ensureObserverStarted();

        const isAuth = store.getState().auth.isAuthenticated;
        if (isAuth) {
          try {
            const canDraw = await dialerService.canDrawOverlays();
            if (canDraw) {
              void dialerService.startOverlayService();
            }
          } catch {}
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [isAuthenticated, accessToken, refreshToken, accessTokenExpiry, refreshTokenExpiry, dispatch]);

  return null;
}

// Shared by the call overlay and push notification taps. Notifications
// deep-link by sending the same fields in their `data` payload,
// e.g. { action: 'LeadDetails', leadId: '123' }.
const handleOverlayAction = (event: any) => {
  console.log('[App] Received notification/overlay action:', event);
  // CRM notifications (Settings > Notification Settings) open their `link`, else their lead, else the Alerts tab.
  if (event?.type === 'notification') {
    void notificationInbox.markReadFromPush(event.notificationId);
    openPushTarget(event);
    return;
  }
  // Any other push may carry just a leadnest:// link.
  if (!event?.action && typeof event?.link === 'string') {
    openDeepLink(event.link);
    return;
  }
  if (!event?.action) return;
  console.log('[App] Handling navigation action:', event);

  switch (event.action) {
    case 'AddLead':
      navigate('AddLead', {
        phone: event.phone || '',
        name: event.name || '',
        email: event.email || '',
        programId: event.programId ? Number(event.programId) : undefined,
        courseId: event.courseId ? Number(event.courseId) : undefined,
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

    case 'RemoteCall':
      // "Tap to call" notification for a call requested from the web CRM.
      void remoteCallService.handleNotificationTap(event);
      break;

    default:
      break;
  }
};

function FirebaseMonitor() {
  useEffect(() => {
    const unsubscribeNotifications = initNotifications({
      onToken: () => {
        // The token is registered with the Lead API by mobileCallingSession (mobile-devices/register,
        // re-registered on rotation) while the user is logged in. Not logged: it is a device credential.
      },
      onForegroundMessage: message => {
        // Firebase notifications are displayed directly in the mobile's notification bar;
        // a CRM notification also bumps the Alerts badge.
        if (message.data?.type === 'notification') void notificationInbox.refresh();
      },
      onNotificationOpened: message => {
        try {
          handleOverlayAction(message.data);
        } catch (error) {
          reportError(error, '[Notifications] Opening a tapped notification failed');
        }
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
  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    type: 'call' | 'overlay' | 'screening' | null;
  }>({
    visible: false,
    type: null,
  });

  const promptOverlayPermission = () => {
    setModalConfig({ visible: true, type: 'overlay' });
  };

  const promptScreeningRole = () => {
    setModalConfig({ visible: true, type: 'screening' });
  };

  useEffect(() => {
    const initialize = async () => {
      try {
        await phoneCallService.initialize();
        await recordingDetector.start();

        // Sync initial auth token if present
        const initialToken = store.getState().auth.accessToken;
        const initialUser = store.getState().auth.user;
        if (initialToken) {
          await dialerService.syncAuthCredentials(
            initialToken,
            ENV.LEAD_API_URL,
            initialUser?.loginId ? String(initialUser.loginId) : undefined,
          );
          void dialerService.startOverlayService();
        }

        // Check essential dialer and call recording permissions
        let hasMissingCallPerms = false;
        try {
          const permStatus = await dialerService.getCallPermissionStatus();
          hasMissingCallPerms = Object.values(permStatus).some(granted => !granted);
        } catch (e) {
          console.warn('[App] Permission check/request error:', e);
        }

        if (hasMissingCallPerms) {
          setModalConfig({ visible: true, type: 'call' });
        } else {
          // If call perms are already granted, ensure observer is started and check overlay & screening
          void phoneCallService.ensureObserverStarted();
          try {
            const canDraw = await dialerService.canDrawOverlays();
            if (!canDraw) {
              promptOverlayPermission();
            } else {
              const canScreen = await dialerService.canRequestCallScreeningRole();
              if (canScreen) {
                const isScreeningHeld = await dialerService.isCallScreeningRoleHeld();
                if (!isScreeningHeld) {
                  promptScreeningRole();
                }
              }
            }
          } catch {}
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
      const nextUser = store.getState().auth.user;
      if (nextToken !== currentToken) {
        currentToken = nextToken;
        if (nextToken) {
          void dialerService.syncAuthCredentials(
            nextToken,
            ENV.LEAD_API_URL,
            nextUser?.loginId ? String(nextUser.loginId) : undefined,
          );
          void dialerService.startOverlayService();

          void (async () => {
            try {
              const canDraw = await dialerService.canDrawOverlays();
              if (!canDraw) {
                promptOverlayPermission();
              }
            } catch {}
          })();
        } else {
          void dialerService.clearAuthCredentials();
          void dialerService.stopOverlayService();
        }
      }
    });

    return () => {
      unsubscribeOverlay();
      unsubscribeStore();
      recordingDetector.stop();
      void phoneCallService.dispose();
    };
  }, []);

  const handleAllow = async () => {
    const currentType = modalConfig.type;
    setModalConfig({ visible: false, type: null });

    if (currentType === 'call') {
      try {
        await dialerService.requestCallPermissions();
        await phoneCallService.ensureObserverStarted();
        const canDraw = await dialerService.canDrawOverlays();
        if (!canDraw) {
          promptOverlayPermission();
        } else {
          const canScreen = await dialerService.canRequestCallScreeningRole();
          if (canScreen) {
            const isScreeningHeld = await dialerService.isCallScreeningRoleHeld();
            if (!isScreeningHeld) {
              promptScreeningRole();
            }
          }
        }
      } catch (err) {
        console.warn('[App] Error requesting call permissions:', err);
      }
    } else if (currentType === 'overlay') {
      void dialerService.requestOverlayPermission();
    } else if (currentType === 'screening') {
      void dialerService.requestCallScreeningRole();
    }
  };

  const handleDeny = async () => {
    const currentType = modalConfig.type;
    setModalConfig({ visible: false, type: null });
    if (currentType === 'call') {
      try {
        const canDraw = await dialerService.canDrawOverlays();
        if (!canDraw) {
          promptOverlayPermission();
        }
      } catch {}
    }
  };

  const getModalTitle = () => {
    switch (modalConfig.type) {
      case 'call':
        return 'Allow LeadNest to access Phone & Calls?';
      case 'overlay':
        return 'Allow LeadNest to display over other apps?';
      case 'screening':
        return 'Set LeadNest as your Caller ID app?';
      default:
        return 'Permission Required';
    }
  };

  const getModalDescription = () => {
    switch (modalConfig.type) {
      case 'call':
        return 'LeadNest needs phone and call tracking permissions to detect incoming calls, track duration, and sync audio recordings for your leads.';
      case 'overlay':
        return 'To show caller details and quick-save leads during calls (like Truecaller), LeadNest needs permission to display over other apps.';
      case 'screening':
        return 'Identify unknown incoming calls and spam automatically on your screen, just like Truecaller.';
      default:
        return '';
    }
  };

  const getModalAllowText = () => {
    switch (modalConfig.type) {
      case 'call':
        return 'Allow';
      case 'overlay':
        return 'Continue to Settings';
      case 'screening':
        return 'Set as Default';
      default:
        return 'Allow';
    }
  };

  const getModalBadgeIcon = () => {
    switch (modalConfig.type) {
      case 'call':
        return 'call';
      case 'overlay':
        return 'layers';
      case 'screening':
        return 'security';
      default:
        return 'layers';
    }
  };

  return (
    <OverlayPermissionModal
      visible={modalConfig.visible}
      title={getModalTitle()}
      description={getModalDescription()}
      allowText={getModalAllowText()}
      denyText="Don't allow"
      badgeIcon={getModalBadgeIcon()}
      onAllow={handleAllow}
      onDeny={handleDeny}
    />
  );
}

/**
 * Opens leadnest:// links (app launched from a link, or a link opened while running). Links that arrive before
 * sign-in are queued by navigationService and opened once the signed-in screens mount.
 */
function DeepLinkMonitor() {
  useEffect(() => {
    void Linking.getInitialURL()
      .then(url => {
        if (url) openDeepLink(url);
      })
      .catch(error => console.warn('[DeepLink] Could not read the launch link:', error));

    const subscription = Linking.addEventListener('url', ({ url }) => openDeepLink(url));
    return () => subscription.remove();
  }, []);

  return null;
}

/**
 * Opens queued deep links once the signed-in screens exist, leaves a screen breadcrumb in crash reports and sends
 * the screen to Matisaar Pulse.
 */
let lastRouteName: string | undefined;
const handleNavigationStateChange = () => {
  flushPendingNavigation();
  const routeName = getCurrentRouteName();
  if (routeName && routeName !== lastRouteName) {
    lastRouteName = routeName;
    logCrashlytics(`[Screen] ${routeName}`);
  }
  // Also when only the params change (another lead's profile).
  const route = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
  trackScreen(route?.name, route?.params as Record<string, unknown> | undefined);
};

/**
 * Matisaar Pulse: screens, activity minutes (touches, time in the foreground, time on calls), errors. Asks
 * LeadService where Pulse is (api/pulse/installation), so it stays off where the installation has monitoring off.
 */
function PulseMonitor() {
  useEffect(() => {
    startPulse({
      getAccessToken: () => store.getState().auth.accessToken,
      getLoginId: () => store.getState().auth.user?.loginId,
      fetchInstallation: async () => {
        const { data } = await baseApi.get('/pulse/installation');
        const info = data?.data;
        return info
          ? { installationId: info.installationId ?? null, collectorUrl: info.collectorUrl ?? null }
          : null;
      },
      subscribePhoneState: callback => dialerService.subscribePhoneState(event => callback(event.state)),
    });
  }, []);

  return null;
}

/** Keeps this phone available for Click-to-Call from the web CRM while the user is logged in. */
function MobileCallingBridge() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    void mobileCallingSession.start(
      () => store.getState().auth.accessToken,
    );

    // An explicit logout unregisters first (DrawerNavigator); this only ends the local session.
    return () => {
      void mobileCallingSession.stop({ unregister: false });
    };
  }, [isAuthenticated]);

  return null;
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppErrorBoundary>
        <Provider store={store}>
          <AuthSessionWatcher />
          <PhoneCallMonitor />
          <MobileCallingBridge />
          <FirebaseMonitor />
          <DeepLinkMonitor />
          <InAppUpdateMonitor />
          <PulseMonitor />

          <NavigationContainer
            ref={navigationRef}
            onReady={handleNavigationStateChange}
            onStateChange={handleNavigationStateChange}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: '#596AF0',
              }}
              // Counts touches for Pulse's activity minutes (only how many, never where).
              onTouchStart={notePulseTouch}
            >
              <StatusBar style="light" />

              <RootNavigator />
            </View>
          </NavigationContainer>
        </Provider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}