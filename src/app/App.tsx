import React, { useEffect, useState } from 'react';
import { View, AppState, Linking, Platform, StyleSheet, type AppStateStatus } from 'react-native';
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
  clearPendingNavigation,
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
import { maybePromptForBackgroundDelivery } from '../firebase/backgroundDelivery';
import { notificationInbox } from '../modules/notifications/services/notificationInbox';
import {
  openDeepLink,
  openPushTarget,
  handleNotificationNavigation,
} from '../modules/notifications/services/notificationLinks';
import { logCrashlytics, reportError, setCrashlyticsUser } from '../firebase/crashlytics';
import {
  initGoogleAnalytics,
  identifyGoogleAnalyticsUser,
  resetGoogleAnalyticsUser,
  resolveAnalyticsContext,
  trackGoogleAnalyticsEvent,
  trackGoogleAnalyticsScreen,
} from '../firebase/analytics';
import { isNavigatorContainerRoute } from '../firebase/screenNames';
import AppErrorBoundary from '../components/AppErrorBoundary';
import OverlayPermissionModal from '../modules/calling/components/OverlayPermissionModal';
import IosCallMonitor from '../modules/calling/components/IosCallMonitor';
import IosToastHost from '../components/IosToastHost';
import { InAppUpdateMonitor } from '../modules/inAppUpdate';
import {
  getInternalAnalyticsId,
  identifyInternalUser,
  trackAnalyticsEvent,
  trackLoginAfterIdentify,
  trackLogoutAndResetIdentity,
} from '../analytics/mixpanelAnalytics';
import baseApi from '../api/baseApi';
import { notePulseTouch, startPulse, trackScreen } from '../monitoring/pulse';

// Initialize global 401 interceptors to handle server-side JWT session expiration
setupAuthInterceptors();

/**
 * Monitors app state transitions (background -> active) and validates JWT session expiry.
 * Keeps users logged in continuously for 7 days via refresh token rotation, even after
 * the 15-minute access token expires.
 */
function useAuthSessionWatcher() {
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
          // Backend GET /api/Users/details/{id} queries Login.Id (`loginId`), not personId.
          const userId = currentUser.loginId || currentUser.id || currentUser.personId;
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

        if (Platform.OS === 'android') {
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
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [isAuthenticated, accessToken, refreshToken, accessTokenExpiry, refreshTokenExpiry, dispatch]);
}

// Shared by the call overlay and push notification taps. Notifications
// deep-link by sending entity fields or action in their `data` payload.
const handleOverlayAction = (event: any) => {
  console.warn('[App] Received notification/overlay action:', event);
  handleNotificationNavigation(event, 'overlay_action');
};

function useFirebaseMonitor() {
  useEffect(() => {
    const unsubscribeNotifications = initNotifications({
      onToken: token => {
        console.log('================ [FCM TOKEN] ================');
        console.log('[FirebaseMonitor] FCM token:', token);
        console.log('==============================================');
        if (token) {
          mobileCallingSession.updatePushToken(token);
        }
      },
      onForegroundMessage: message => {
        console.warn('[FirebaseMonitor] Foreground notification received:', message.messageId);
        // Firebase notifications are displayed directly in the mobile's notification bar;
        // a CRM notification also bumps the Alerts badge.
        if (message.data?.type === 'notification') void notificationInbox.refresh();
      },
      onNotificationOpened: message => {
        console.warn('[FirebaseMonitor] Notification opened/tapped:', message.messageId);
        void trackGoogleAnalyticsEvent('notification_opened', { source: 'fcm_opened' });
        try {
          handleNotificationNavigation(
            {
              ...(message.data || {}),
              _messageId: message.messageId,
            },
            'fcm_opened',
          );
        } catch (error) {
          reportError(error, '[Notifications] Opening a tapped notification failed');
        }
      },
    });

    void initGoogleAnalytics();

    // Analytics identifies users by internal numeric loginId and stores non-PII
    // role/tenant/org/status metadata. Restored sessions do not generate a synthetic login event.
    let currentUser = store.getState().auth.user;
    let currentToken = store.getState().auth.accessToken;
    let currentAnalyticsId = getInternalAnalyticsId(currentUser);
    let authSyncQueue: Promise<void> = Promise.resolve();
    const enqueueAuthSync = (task: () => Promise<void> | void) => {
      authSyncQueue = authSyncQueue
        .then(() => Promise.resolve(task()))
        .catch(() => {});
    };

    const syncAnalyticsProfile = async (
      analyticsId: string,
      userObj: Record<string, any> | null | undefined,
      token: string | null | undefined,
    ) => {
      const ctx = resolveAnalyticsContext(userObj, token);
      await identifyInternalUser(analyticsId, userObj?.username, ctx
        ? {
            user_role: ctx.userRole,
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
            account_status: ctx.accountStatus,
          }
        : undefined);
      await identifyGoogleAnalyticsUser(userObj, token);
    };

    if (currentAnalyticsId) {
      enqueueAuthSync(() =>
        syncAnalyticsProfile(currentAnalyticsId as string, currentUser, currentToken),
      );
    } else {
      if (Platform.OS === 'ios') {
        notificationInbox.setUnreadCount(0);
      }
      enqueueAuthSync(() => resetGoogleAnalyticsUser());
    }

    // Tag crash reports with the signed-in user.
    void setCrashlyticsUser(currentUser);
    const unsubscribeStore = store.subscribe(() => {
      const nextUser = store.getState().auth.user;
      const nextToken = store.getState().auth.accessToken;
      const userChanged = nextUser !== currentUser;
      const tokenChanged = nextToken !== currentToken;
      if (userChanged) {
        currentUser = nextUser;
        void setCrashlyticsUser(nextUser);
      }
      if (tokenChanged) {
        currentToken = nextToken;
      }

      const nextAnalyticsId = getInternalAnalyticsId(nextUser);
      if (nextAnalyticsId === currentAnalyticsId) {
        if ((userChanged || tokenChanged) && nextAnalyticsId) {
          enqueueAuthSync(() =>
            syncAnalyticsProfile(nextAnalyticsId, nextUser, nextToken),
          );
        }
        return;
      }
      const previousAnalyticsId = currentAnalyticsId;
      currentAnalyticsId = nextAnalyticsId;

      if (!nextAnalyticsId) {
        // Centralized: covers explicit logout and session-expiry logout.
        if (previousAnalyticsId) {
          notificationInbox.setUnreadCount(0);
          enqueueAuthSync(() => trackLogoutAndResetIdentity());
        } else {
          enqueueAuthSync(() => resetGoogleAnalyticsUser());
        }
      } else if (previousAnalyticsId) {
        // Defensive account switch: close the old identity before identifying the new one.
        enqueueAuthSync(async () => {
          await trackLogoutAndResetIdentity();
          await trackLoginAfterIdentify(nextAnalyticsId, nextUser?.username, nextUser, nextToken);
        });
      } else {
        // A newly authenticated Redux user; a persisted user was already present on mount.
        enqueueAuthSync(() =>
          trackLoginAfterIdentify(nextAnalyticsId, nextUser?.username, nextUser, nextToken),
        );
      }
    });

    return () => {
      unsubscribeNotifications();
      unsubscribeStore();
    };
  }, []);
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
function useDeepLinkMonitor() {
  useEffect(() => {
    void Linking.getInitialURL()
      .then(url => {
        if (url) openDeepLink(url);
      })
      .catch(error => console.warn('[DeepLink] Could not read the launch link:', error));

    const subscription = Linking.addEventListener('url', ({ url }) => openDeepLink(url));
    return () => subscription.remove();
  }, []);
}

/**
 * Opens queued deep links once the signed-in screens exist, leaves a screen breadcrumb in crash reports and sends
 * the screen to Matisaar Pulse.
 */
let lastRouteName: string | undefined;
const handleNavigationStateChange = () => {
  flushPendingNavigation();
  const routeName = getCurrentRouteName();
  if (
    routeName &&
    !isNavigatorContainerRoute(routeName) &&
    routeName !== lastRouteName
  ) {
    lastRouteName = routeName;
    logCrashlytics(`[Screen] ${routeName}`);
    // `routeName` is the static React Navigation route name, never params or a URL.
    void trackAnalyticsEvent('Screen Viewed', { screen_name: routeName });
    void trackGoogleAnalyticsScreen(routeName);
  }
  // Also when only the params change (another lead's profile).
  const route = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
  trackScreen(route?.name, route?.params as Record<string, unknown> | undefined);
};

/**
 * Matisaar Pulse: screens, activity minutes (touches, time in the foreground, time on calls), errors. Asks
 * LeadService where Pulse is (api/pulse/installation), so it stays off where the installation has monitoring off.
 */
function usePulseMonitor() {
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
      subscribePhoneState:
        Platform.OS === 'ios'
          ? undefined
          : callback => dialerService.subscribePhoneState(event => callback(event.state)),
    });
  }, []);
}

/** Keeps this phone available for Click-to-Call from the web CRM while the user is logged in. */
function useMobileCallingBridge() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const wasAuthenticatedRef = React.useRef(isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) {
      if (wasAuthenticatedRef.current) {
        clearPendingNavigation();
        notificationInbox.setUnreadCount(0);
      }
      wasAuthenticatedRef.current = false;
      return;
    }
    wasAuthenticatedRef.current = true;

    void mobileCallingSession.start(
      () => store.getState().auth.accessToken,
    );

    // Push only reaches a closed app when Android lets it run in the background: ask once the home screen has settled.
    const backgroundPromptTimer = setTimeout(() => {
      if (AppState.currentState === 'active') {
        void maybePromptForBackgroundDelivery();
      }
    }, 5000);

    // An explicit logout unregisters first (DrawerNavigator); this only ends the local session.
    return () => {
      clearTimeout(backgroundPromptTimer);
      void mobileCallingSession.stop({ unregister: false });
    };
  }, [isAuthenticated]);
}

function AppContent() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  useAuthSessionWatcher();
  useMobileCallingBridge();
  useFirebaseMonitor();
  useDeepLinkMonitor();
  usePulseMonitor();

  // Ensure auth/stack swaps (Login <-> AppStack) sync current leaf screen idempotently.
  useEffect(() => {
    if (navigationRef.isReady()) {
      handleNavigationStateChange();
    }
  }, [isAuthenticated]);

  return (
    <View
      style={styles.rootContainer}
      // Counts touches for Pulse's activity minutes (only how many, never where).
      onTouchStart={notePulseTouch}
    >
      <NavigationContainer
        ref={navigationRef}
        onReady={handleNavigationStateChange}
        onStateChange={handleNavigationStateChange}
      >
        <View style={styles.navigationWrapper}>
          <StatusBar style="dark" />
          <RootNavigator />
        </View>
      </NavigationContainer>

      {/* Floating UI overlays and modals mounted stably above NavigationContainer */}
      {Platform.OS === 'android' ? <PhoneCallMonitor /> : null}
      <IosCallMonitor />
      <IosToastHost />
      <InAppUpdateMonitor />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppErrorBoundary>
        <Provider store={store}>
          <AppContent />
        </Provider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  navigationWrapper: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
