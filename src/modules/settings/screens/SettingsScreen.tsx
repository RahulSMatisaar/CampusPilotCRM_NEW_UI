import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import type { AppDispatch, RootState } from '../../../store';
import { logout, userProfileUpdated } from '../../../store/slices/authSlice';
import { logoutApi, getUserDetailsApi } from '../../../api/authApi';
import { CacheManager } from '../../../services/cache';
import { showToast } from '../../../components/Toast';
import { colors } from '../../../theme/colors';

import { getRegisteredUserRawPhone, formatDisplayMobile } from '../../calling/utils/registeredNumberUtils';

import { dialerService } from '../../calling/services/dialerService';
import { mobileCallingSession } from '../../calling/services/mobileCallingSession';
import OverlayPermissionModal from '../../calling/components/OverlayPermissionModal';
import LogoutSheet from '../../auth/screens/LogoutSheet';

import {
  inAppUpdateService,
  UpdateAvailability,
  type AppVersionInfo,
  type InAppUpdateUiState,
} from '../../inAppUpdate';

const SCREEN_WIDTH = Dimensions.get('window').width;

const CALL_PERMISSION_LABELS: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Phone state detection',
  'android.permission.READ_PHONE_NUMBERS': 'Phone number matching',
  'android.permission.CALL_PHONE': 'Direct calling integration',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer calls from CRM',
  'android.permission.READ_CALL_LOG': 'Call log & duration sync',
  'android.permission.READ_MEDIA_AUDIO': 'Audio recording access',
  'android.permission.READ_EXTERNAL_STORAGE': 'Storage access',
  'android.permission.POST_NOTIFICATIONS': 'Push notifications',
};

function getInitials(name?: string): string {
  if (!name || !name.trim()) return 'CR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export default function SettingsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();

  // Redux user details
  const user = useSelector((state: RootState) => state.auth.user);
  const refreshToken = useSelector((state: RootState) => state.auth.refreshToken);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  const userName = user?.fullName || user?.username || 'Counselor';
  const userEmail = user?.email || 'counselor@campuspilot.in';
  const registeredRawMobile = getRegisteredUserRawPhone(user);
  const formattedMobile = formatDisplayMobile(registeredRawMobile);
  const userRole =
    user?.roles && user.roles.length > 0 ? user.roles[0] : 'Admissions Counselor';
  const userInitials = getInitials(userName);

  // App Update State
  const [updateUiState, setUpdateUiState] = useState<InAppUpdateUiState>(() =>
    inAppUpdateService.getState(),
  );
  const [appVersionInfo, setAppVersionInfo] = useState<AppVersionInfo | null>(null);
  const [manualMessage, setManualMessage] = useState<string | null>(null);

  // Permissions & Cache State
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [permLoading, setPermLoading] = useState(false);
  const [cacheCount, setCacheCount] = useState<number>(0);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    type: 'call' | 'overlay' | null;
  }>({ visible: false, type: null });

  // 1. Subscribe to In-App Update Service state
  useEffect(() => {
    const unsubscribe = inAppUpdateService.subscribeState((newState) => {
      setUpdateUiState(newState);
      if (newState.manualCheckMessage) {
        setManualMessage(newState.manualCheckMessage);
      }
    });

    void inAppUpdateService.getAppVersionInfo().then(setAppVersionInfo);

    return () => {
      unsubscribe();
    };
  }, []);

  // 2. Refresh permissions and local cache stats
  const refreshStatus = useCallback(async () => {
    try {
      const grants = await dialerService.getCallPermissionStatus();
      setPermissionGrants(grants);
    } catch {
      // keep existing grants
    }

    try {
      const canDraw = await dialerService.canDrawOverlays();
      setOverlayGranted(canDraw);
    } catch {
      setOverlayGranted(false);
    }

    try {
      const keys = CacheManager.getAllKeys();
      setCacheCount(keys.length);
    } catch {
      setCacheCount(0);
    }

    if (user && !user.mobileNumber) {
      const userId = user.personId || user.loginId || (user as any).id;
      if (userId) {
        try {
          const res = await getUserDetailsApi(userId);
          if (res?.data?.data) {
            dispatch(userProfileUpdated(res.data.data));
          }
        } catch {
          // ignore network failure
        }
      }
    }
  }, [user, dispatch]);

  useFocusEffect(
    useCallback(() => {
      void refreshStatus();
      void inAppUpdateService.getAppVersionInfo().then(setAppVersionInfo);
    }, [refreshStatus]),
  );

  // Manual Update Check Handler
  const handleCheckForUpdates = async () => {
    setManualMessage(null);
    try {
      const response = await inAppUpdateService.checkUpdateManual();
      setManualMessage(response.message);
      if (!response.isAvailable && !response.info?.error) {
        showToast("You're using the latest version of LeadNest");
      }
    } catch (e: any) {
      setManualMessage(e?.message ?? 'Failed to check for updates');
    }
  };

  // Trigger flexible download
  const handleStartFlexibleDownload = async () => {
    setManualMessage('Starting background download...');
    await inAppUpdateService.startFlexibleUpdate();
  };

  // Complete downloaded update
  const handleCompleteUpdate = async () => {
    await inAppUpdateService.completeUpdate();
  };

  // Sign out flow
  const handleLogout = async () => {
    try {
      await mobileCallingSession.stop({ unregister: true });
      if (refreshToken) {
        await logoutApi(refreshToken);
      }
    } catch (error) {
      console.log('[Settings] Logout API Error:', error);
    } finally {
      void dialerService.clearAuthCredentials();
      void dialerService.stopOverlayService();
      CacheManager.clearAll();
      setLogoutVisible(false);
      dispatch(logout());
    }
  };

  // Cache clear
  const handleClearCache = () => {
    try {
      CacheManager.clearAll();
      setCacheCount(0);
      showToast('Local cache cleared successfully');
    } catch {
      showToast('Failed to clear cache');
    }
  };

  // Open System Settings for Notifications
  const handleOpenNotificationSettings = () => {
    void Linking.openSettings();
  };

  // Permission grants
  const handleGrantCallPermissions = () => {
    setModalConfig({ visible: true, type: 'call' });
  };

  const handleGrantOverlayPermission = () => {
    setModalConfig({ visible: true, type: 'overlay' });
  };

  const handleTestOverlay = async () => {
    try {
      const canDraw = await dialerService.canDrawOverlays();
      if (!canDraw) {
        setModalConfig({ visible: true, type: 'overlay' });
        return;
      }
      await dialerService.showOverlay(
        '9876543210',
        'incoming',
        'Sample Lead',
        '1',
        undefined,
        'Demo',
      );
      showToast('Over-Screen displayed');
    } catch {
      showToast('Failed to open overlay');
    }
  };

  const handleAllowModal = async () => {
    const currentType = modalConfig.type;
    setModalConfig({ visible: false, type: null });

    if (currentType === 'call') {
      setPermLoading(true);
      try {
        const grants = await dialerService.requestCallPermissions();
        setPermissionGrants(grants);
      } finally {
        setPermLoading(false);
      }
    } else if (currentType === 'overlay') {
      try {
        await dialerService.requestOverlayPermission();
      } catch {
        showToast('Failed to open overlay settings');
      }
    }
  };

  const allCallPermsGranted =
    Object.keys(CALL_PERMISSION_LABELS).length > 0 &&
    Object.keys(CALL_PERMISSION_LABELS).every((key) => permissionGrants[key]);

  // Priority Label helper
  const getPriorityLabel = (priority?: number) => {
    if (priority === undefined || priority === null || priority < 0) return null;
    if (priority >= 4) return { text: `Priority ${priority}/5 (Mandatory)`, color: '#DC2626', bg: '#FEE2E2' };
    if (priority >= 2) return { text: `Priority ${priority}/5 (Flexible)`, color: '#2563EB', bg: '#DBEAFE' };
    return { text: `Priority ${priority}/5 (Optional)`, color: '#16A34A', bg: '#DCFCE7' };
  };

  const priorityMeta = getPriorityLabel(updateUiState.updateInfo?.updatePriority);

  return (
    <View style={styles.container}>
      {/* HEADER BAR */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <View style={styles.headerLeft}>
          {navigation?.openDrawer && (
            <TouchableOpacity
              style={styles.menuButton}
              activeOpacity={0.7}
              onPress={() => navigation.openDrawer()}
            >
              <MaterialIcons name="menu" size={22} color="#1F2937" />
            </TouchableOpacity>
          )}

          <View style={styles.headerTitles}>
            <Text style={styles.headerTitle}>Settings</Text>
            <Text style={styles.headerSubtitle}>Account, Updates & System Preferences</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* =================================================================== */}
        {/* SECTION A: ACCOUNT SETTINGS */}
        {/* =================================================================== */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#EEF2FF' }]}>
              <MaterialIcons name="person-outline" size={20} color={colors.primary} />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Account Settings</Text>
              <Text style={styles.sectionDesc}>Authenticated CRM session and counselor profile</Text>
            </View>
          </View>

          {/* Profile Card */}
          <View style={styles.profileRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{userInitials}</Text>
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.profileName} numberOfLines={1}>
                {userName}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {userEmail}
              </Text>
              <Text style={styles.profileMobile} numberOfLines={1}>
                {formattedMobile ? `Mobile: ${formattedMobile}` : 'Mobile: Not available'}
              </Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{userRole}</Text>
              </View>
            </View>
          </View>

          {/* Session Status */}
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Session Status</Text>
            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isAuthenticated ? '#16A34A' : '#EF4444' },
                ]}
              />
              <Text
                style={[
                  styles.statusPillText,
                  { color: isAuthenticated ? '#16A34A' : '#EF4444' },
                ]}
              >
                {isAuthenticated ? 'Active & Synchronized' : 'Signed Out'}
              </Text>
            </View>
          </View>

          {/* Sign Out Action */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => setLogoutVisible(true)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="logout" size={18} color="#DC2626" />
            <Text style={styles.logoutText}>Sign Out from LeadNest</Text>
          </TouchableOpacity>
        </View>

        {/* =================================================================== */}
        {/* SECTION B: APP UPDATES (FULLY IMPLEMENTED) */}
        {/* =================================================================== */}
        <View style={[styles.sectionCard, styles.updateHighlightCard]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#EEF2FF' }]}>
              <MaterialCommunityIcons
                name="cloud-sync-outline"
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>App Updates</Text>
              <Text style={styles.sectionDesc}>
                Official Google Play Smart In-App Update Engine
              </Text>
            </View>
          </View>

          {/* Dynamic App Version Rows */}
          <View style={styles.versionContainer}>
            <View style={styles.versionBadgeRow}>
              <View style={styles.versionColumn}>
                <Text style={styles.versionSubLabel}>Installed Version</Text>
                <Text style={styles.versionValue}>
                  v{appVersionInfo?.versionName ?? '1.1.1'}
                </Text>
              </View>

              <View style={styles.versionDivider} />

              <View style={styles.versionColumn}>
                <Text style={styles.versionSubLabel}>Version Code</Text>
                <Text style={styles.versionValue}>
                  Build #{appVersionInfo?.versionCode ?? '2'}
                </Text>
              </View>

              <View style={styles.versionDivider} />

              <View style={styles.versionColumn}>
                <Text style={styles.versionSubLabel}>Update Status</Text>
                <Text
                  style={[
                    styles.versionValue,
                    {
                      color: updateUiState.isDownloaded
                        ? '#16A34A'
                        : updateUiState.isDownloading
                        ? colors.primary
                        : updateUiState.updateInfo?.updateAvailability ===
                          UpdateAvailability.AVAILABLE
                        ? '#D97706'
                        : '#16A34A',
                    },
                  ]}
                >
                  {updateUiState.isDownloaded
                    ? 'Ready to Install'
                    : updateUiState.isDownloading
                    ? `${updateUiState.downloadPercent}%`
                    : updateUiState.updateInfo?.updateAvailability ===
                      UpdateAvailability.AVAILABLE
                    ? 'Update Found'
                    : 'Up to Date'}
                </Text>
              </View>
            </View>
          </View>

          {/* Priority Meta & Smart Policy Details */}
          {priorityMeta && (
            <View style={[styles.priorityCard, { backgroundColor: priorityMeta.bg }]}>
              <MaterialIcons name="flag" size={16} color={priorityMeta.color} />
              <Text style={[styles.priorityText, { color: priorityMeta.color }]}>
                {priorityMeta.text}
              </Text>
            </View>
          )}

          {/* Download Progress Bar (When downloading flexible update) */}
          {updateUiState.isDownloading && (
            <View style={styles.progressSection}>
              <View style={styles.progressTextRow}>
                <Text style={styles.progressLabel}>Downloading update in background...</Text>
                <Text style={styles.progressPercent}>{updateUiState.downloadPercent}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.max(0, Math.min(100, updateUiState.downloadPercent))}%` },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Ready to Install Notification */}
          {updateUiState.isDownloaded && (
            <View style={styles.downloadedBanner}>
              <MaterialIcons name="check-circle" size={20} color="#16A34A" />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.downloadedTitle}>Update Ready to Apply</Text>
                <Text style={styles.downloadedSub}>
                  The new package has been downloaded and verified by Google Play.
                </Text>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.updateActionsRow}>
            {updateUiState.isDownloaded ? (
              <TouchableOpacity
                style={[styles.actionBtn, styles.installBtn]}
                onPress={handleCompleteUpdate}
                activeOpacity={0.8}
              >
                <MaterialIcons name="restart-alt" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Install & Restart Now</Text>
              </TouchableOpacity>
            ) : updateUiState.updateInfo?.updateAvailability ===
                UpdateAvailability.AVAILABLE &&
              !updateUiState.isDownloading ? (
              <TouchableOpacity
                style={[styles.actionBtn, styles.downloadBtn]}
                onPress={handleStartFlexibleDownload}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="download" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Download Update</Text>
              </TouchableOpacity>
            ) : null}

            {/* Check for Updates Button */}
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.checkBtn,
                (updateUiState.isChecking || updateUiState.isDownloading) &&
                  styles.btnDisabled,
              ]}
              onPress={handleCheckForUpdates}
              disabled={updateUiState.isChecking || updateUiState.isDownloading}
              activeOpacity={0.8}
            >
              {updateUiState.isChecking ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialIcons name="refresh" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.actionBtnText}>
                {updateUiState.isChecking ? 'Checking Google Play...' : 'Check for Updates'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* User Feedback Message / Error / Fallback */}
          {manualMessage && (
            <View
              style={[
                styles.messageBox,
                manualMessage.toLowerCase().includes('fail') ||
                manualMessage.toLowerCase().includes('unreachable')
                  ? styles.messageBoxError
                  : styles.messageBoxSuccess,
              ]}
            >
              <MaterialIcons
                name={
                  manualMessage.toLowerCase().includes('fail') ||
                  manualMessage.toLowerCase().includes('unreachable')
                    ? 'error-outline'
                    : 'check-circle-outline'
                }
                size={18}
                color={
                  manualMessage.toLowerCase().includes('fail') ||
                  manualMessage.toLowerCase().includes('unreachable')
                    ? '#DC2626'
                    : '#16A34A'
                }
              />
              <Text
                style={[
                  styles.messageText,
                  {
                    color:
                      manualMessage.toLowerCase().includes('fail') ||
                      manualMessage.toLowerCase().includes('unreachable')
                        ? '#991B1B'
                        : '#166534',
                  },
                ]}
              >
                {manualMessage}
              </Text>
            </View>
          )}
        </View>

        {/* =================================================================== */}
        {/* SECTION C: NOTIFICATIONS */}
        {/* =================================================================== */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#FEF3C7' }]}>
              <MaterialIcons name="notifications-none" size={20} color="#D97706" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Notifications</Text>
              <Text style={styles.sectionDesc}>CRM lead alerts & background incoming call pushes</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Cloud Messaging (FCM)</Text>
              <Text style={styles.infoSubtext}>Real-time delivery for counselor assignments</Text>
            </View>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, { backgroundColor: '#16A34A' }]} />
              <Text style={[styles.statusPillText, { color: '#16A34A' }]}>Connected</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Web Click-to-Call Bridge</Text>
              <Text style={styles.infoSubtext}>Receives mobile dial triggers from web dashboard</Text>
            </View>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, { backgroundColor: '#16A34A' }]} />
              <Text style={[styles.statusPillText, { color: '#16A34A' }]}>Active</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.outlineButton}
            onPress={handleOpenNotificationSettings}
            activeOpacity={0.8}
          >
            <MaterialIcons name="settings" size={17} color={colors.primary} />
            <Text style={styles.outlineButtonText}>System Notification Settings</Text>
          </TouchableOpacity>
        </View>

        {/* =================================================================== */}
        {/* SECTION D: PRIVACY & SECURITY */}
        {/* =================================================================== */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#DCFCE7' }]}>
              <MaterialIcons name="security" size={20} color="#16A34A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Privacy & Device Security</Text>
              <Text style={styles.sectionDesc}>Android runtime permissions and local cache hygiene</Text>
            </View>
          </View>

          {/* Permissions Overview */}
          <View style={styles.permissionSection}>
            <Text style={styles.subSectionTitle}>Call Management Permissions</Text>
            <Text style={styles.subSectionDesc}>
              Required to detect admissions calls, record call duration, and auto-sync records.
            </Text>

            {Object.entries(CALL_PERMISSION_LABELS).map(([key, label]) => {
              const isGranted = !!permissionGrants[key];
              return (
                <View key={key} style={styles.permissionItem}>
                  <Text style={styles.permissionItemLabel}>{label}</Text>
                  <View
                    style={[
                      styles.permBadge,
                      { backgroundColor: isGranted ? '#DCFCE7' : '#F3F4F6' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.permBadgeText,
                        { color: isGranted ? '#16A34A' : '#9CA3AF' },
                      ]}
                    >
                      {isGranted ? 'Granted' : 'Missing'}
                    </Text>
                  </View>
                </View>
              );
            })}

            {!allCallPermsGranted && (
              <TouchableOpacity
                style={styles.primaryActionButton}
                onPress={handleGrantCallPermissions}
                disabled={permLoading}
                activeOpacity={0.8}
              >
                {permLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialIcons name="check" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryActionText}>Grant Missing Call Permissions</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.divider} />

          {/* Over-Screen (Truecaller-style) */}
          <View style={styles.permissionSection}>
            <Text style={styles.subSectionTitle}>Over-Screen Caller Details</Text>
            <Text style={styles.subSectionDesc}>
              Displays lead name, stage, and quick remarks over other apps when answering a student call.
            </Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Display Over Other Apps</Text>
              <View
                style={[
                  styles.permBadge,
                  { backgroundColor: overlayGranted ? '#DCFCE7' : '#FEE2E2' },
                ]}
              >
                <Text
                  style={[
                    styles.permBadgeText,
                    { color: overlayGranted ? '#16A34A' : '#DC2626' },
                  ]}
                >
                  {overlayGranted ? 'Allowed' : 'Not Allowed'}
                </Text>
              </View>
            </View>

            <View style={styles.overlayButtonsRow}>
              {!overlayGranted && (
                <TouchableOpacity
                  style={[styles.outlineButton, { flex: 1 }]}
                  onPress={handleGrantOverlayPermission}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="layers" size={16} color={colors.primary} />
                  <Text style={styles.outlineButtonText}>Enable Overlay</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.outlineButton, { flex: 1, borderColor: '#10B981' }]}
                onPress={handleTestOverlay}
                activeOpacity={0.8}
              >
                <MaterialIcons name="play-circle-outline" size={16} color="#10B981" />
                <Text style={[styles.outlineButtonText, { color: '#10B981' }]}>Test Over-Screen</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Local Cache Management */}
          <View style={styles.permissionSection}>
            <Text style={styles.subSectionTitle}>Storage & Local Cache</Text>
            <Text style={styles.subSectionDesc}>
              Locally cached lead lists and metadata enable instant offline search and zero-lag rendering.
            </Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Cached Records</Text>
              <Text style={styles.cacheCount}>
                {cacheCount} {cacheCount === 1 ? 'record' : 'records'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.clearCacheBtn}
              onPress={handleClearCache}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete-outline" size={17} color="#DC2626" />
              <Text style={styles.clearCacheText}>Clear Local Cache</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* =================================================================== */}
        {/* SECTION E: ABOUT LEADNEST */}
        {/* =================================================================== */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#F3F4F6' }]}>
              <MaterialIcons name="info-outline" size={20} color="#4B5563" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>About LeadNest</Text>
              <Text style={styles.sectionDesc}>Application build metadata & organization specifications</Text>
            </View>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Application</Text>
            <Text style={styles.aboutValue}>LeadNest CRM</Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Version</Text>
            <Text style={styles.aboutValue}>
              v{appVersionInfo?.versionName ?? '1.1.1'}
            </Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Version Code</Text>
            <Text style={styles.aboutValue}>
              {appVersionInfo?.versionCode ?? 2}
            </Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Package Name</Text>
            <Text style={styles.aboutValue}>
              {appVersionInfo?.packageName ?? 'com.matisaar.campuspilotcrm'}
            </Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Runtime Engine</Text>
            <Text style={styles.aboutValue}>Hermes (New Architecture)</Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Platform Target</Text>
            <Text style={styles.aboutValue}>Android SDK 36</Text>
          </View>

          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>Publisher</Text>
            <Text style={styles.aboutValue}>Matisaar Edtech Pvt Ltd</Text>
          </View>
        </View>
      </ScrollView>

      {/* OVERLAY & CALL PERMISSIONS MODAL */}
      <OverlayPermissionModal
        visible={modalConfig.visible}
        title={
          modalConfig.type === 'call'
            ? 'Allow LeadNest to access Phone & Calls?'
            : 'Allow LeadNest to display over other apps?'
        }
        description={
          modalConfig.type === 'call'
            ? 'LeadNest needs phone and call tracking permissions to detect calls, record duration, and track lead conversations.'
            : 'To show caller details and quick-save leads during calls (like Truecaller), LeadNest needs permission to display over other apps.'
        }
        allowText={modalConfig.type === 'call' ? 'Allow' : 'Continue to Settings'}
        denyText="Don't allow"
        badgeIcon={modalConfig.type === 'call' ? 'call' : 'layers'}
        onAllow={handleAllowModal}
        onDeny={() => setModalConfig({ visible: false, type: null })}
      />

      {/* LOGOUT CONFIRMATION SHEET */}
      <LogoutSheet
        visible={logoutVisible}
        onCancel={() => setLogoutVisible(false)}
        onLogout={handleLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
    fontWeight: '500',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EEF0F3',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  updateHighlightCard: {
    borderColor: '#C7D2FE',
    borderWidth: 1.5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  sectionDesc: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 1,
  },

  /* SECTION A: PROFILE */
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 12.5,
    color: '#6B7280',
    marginBottom: 2,
  },
  profileMobile: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 6,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#374151',
  },
  infoSubtext: {
    fontSize: 11.5,
    color: '#9CA3AF',
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 14,
    gap: 8,
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* SECTION B: APP UPDATES */
  versionContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 12,
  },
  versionBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  versionColumn: {
    flex: 1,
    alignItems: 'center',
  },
  versionSubLabel: {
    fontSize: 10.5,
    color: '#6B7280',
    fontWeight: '500',
    marginBottom: 3,
  },
  versionValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  versionDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  priorityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 12,
    gap: 6,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressSection: {
    marginBottom: 14,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  downloadedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  downloadedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  downloadedSub: {
    fontSize: 11,
    color: '#15803D',
    marginTop: 1,
  },
  updateActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  checkBtn: {
    backgroundColor: colors.primary,
  },
  downloadBtn: {
    backgroundColor: '#2563EB',
  },
  installBtn: {
    backgroundColor: '#16A34A',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  messageBoxSuccess: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  messageBoxError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  messageText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },

  /* SECTION C: NOTIFICATIONS & PRIVACY */
  outlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 10,
    gap: 6,
  },
  outlineButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  subSectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
  },
  subSectionDesc: {
    fontSize: 11.5,
    color: '#6B7280',
    marginBottom: 10,
    lineHeight: 16,
  },
  permissionSection: {
    paddingVertical: 2,
  },
  permissionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F1F5F9',
  },
  permissionItemLabel: {
    fontSize: 12.5,
    color: '#374151',
  },
  permBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  permBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 10,
    gap: 6,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  overlayButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  cacheCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  clearCacheBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingVertical: 9,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  clearCacheText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* SECTION E: ABOUT */
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F1F5F9',
  },
  aboutLabel: {
    fontSize: 13,
    color: '#6B7280',
  },
  aboutValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
});
