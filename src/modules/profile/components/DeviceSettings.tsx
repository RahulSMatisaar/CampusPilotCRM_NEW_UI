import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, AppState, Linking, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { dialerService } from '../../calling/services/dialerService';
import { CacheManager } from '../../../services/cache';
import { showToast } from '../../../components/Toast';
import {
  getBackgroundDeliveryStatus,
  openNotificationSettings,
  openOemBackgroundSettings,
  requestUnrestrictedBattery,
  type BackgroundDeliveryStatus,
} from '../../../firebase/backgroundDelivery';
import {
  getFcmToken,
  getIosNotificationPermissionStatus,
  requestNotificationPermission,
  syncIosTopicSubscription,
  type IosNotificationPermissionStatus,
} from '../../../firebase/notifications';

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;

const IOS_NOTIFICATION_STATUS_LABELS: Record<IosNotificationPermissionStatus, string> = {
  authorized: 'Enabled',
  provisional: 'Provisional',
  denied: 'Disabled',
  not_determined: 'Not Requested',
};

// Moved here from the old Settings screen: storage, call permissions and the over-screen permission.
const PERMISSION_LABELS: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Read phone state',
  'android.permission.READ_PHONE_NUMBERS': 'Read phone numbers',
  'android.permission.CALL_PHONE': 'Make calls',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer calls',
  'android.permission.READ_CALL_LOG': 'Read call log',
  'android.permission.READ_MEDIA_AUDIO': 'Access audio files',
  'android.permission.READ_EXTERNAL_STORAGE': 'Access storage',
};

export default function DeviceSettings() {
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cacheCount, setCacheCount] = useState<number>(0);
  const [delivery, setDelivery] = useState<BackgroundDeliveryStatus | null>(null);
  const [iosNotificationStatus, setIosNotificationStatus] =
    useState<IosNotificationPermissionStatus | null>(null);

  const refreshStatus = useCallback(async () => {
    if (Platform.OS === 'android') {
      try {
        const grants = await dialerService.getCallPermissionStatus();
        setPermissionGrants(grants);
      } catch (e) {
        // leave grants as-is on error
      }

      try {
        const canDraw = await dialerService.canDrawOverlays();
        setOverlayGranted(canDraw);
      } catch {
        setOverlayGranted(false);
      }

      try {
        setDelivery(await getBackgroundDeliveryStatus());
      } catch {
        setDelivery(null);
      }
    }

    if (Platform.OS === 'ios') {
      try {
        setIosNotificationStatus(await getIosNotificationPermissionStatus());
      } catch {
        setIosNotificationStatus('not_determined');
      }
    }

    try {
      const keys = CacheManager.getAllKeys();
      setCacheCount(keys.length);
    } catch {
      setCacheCount(0);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshStatus();
    }, [refreshStatus])
  );

  // Coming back from a system settings screen does not refocus the screen: re-read the status then too.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshStatus();
    });
    return () => subscription.remove();
  }, [refreshStatus]);

  const handleGrantAll = async () => {
    setLoading(true);
    try {
      const grants = await dialerService.requestCallPermissions();
      setPermissionGrants(grants);
    } finally {
      setLoading(false);
    }
  };

  const handleGrantOverlay = async () => {
    try {
      await dialerService.requestOverlayPermission();
    } catch {
      showToast('Failed to open overlay settings');
    }
  };

  const handleTestOverlay = async () => {
    try {
      const canDraw = await dialerService.canDrawOverlays();
      if (!canDraw) {
        showToast('Please grant "Display over other apps" first');
        await dialerService.requestOverlayPermission();
        return;
      }
      await dialerService.showOverlay(
        '9876543210',
        'incoming',
        'Sample Student',
        '1',
        undefined,
        'New',
      );
      showToast('Over-Screen opened on screen');
    } catch (e) {
      showToast('Failed to open overlay');
    }
  };

  const handleClearCache = () => {
    try {
      CacheManager.clearAll();
      setCacheCount(0);
      showToast('Local cache cleared successfully');
    } catch (error) {
      showToast('Failed to clear cache');
    }
  };

  const handleIosNotificationAction = async () => {
    if (iosNotificationStatus === 'not_determined') {
      const granted = await requestNotificationPermission();
      if (granted) {
        const token = await getFcmToken();
        if (token) {
          void syncIosTopicSubscription();
        }
      }
      await refreshStatus();
      return;
    }

    try {
      await Linking.openSettings();
    } catch {
      showToast('Failed to open notification settings');
    }
  };

  return (
    <View style={isIos ? styles.iosContainer : undefined}>
      {/* Storage & Cache */}
      <View style={[styles.card, isIos && styles.iosCard]}>
        <Text style={styles.cardTitle} maxFontSizeMultiplier={iosSmallMaxFont}>
          Storage & Cache
        </Text>
        <Text style={styles.explanation} maxFontSizeMultiplier={iosMaxFont}>
          Locally cached metadata and lead lists provide instant app loading and offline resilience.
        </Text>

        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel} maxFontSizeMultiplier={iosMaxFont}>
            Cached Items
          </Text>
          <Text
            style={[styles.cacheCountText, isIos && styles.iosTabularNums]}
            maxFontSizeMultiplier={iosSmallMaxFont}
          >
            {cacheCount} {cacheCount === 1 ? 'item' : 'items'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, styles.clearCacheButton, isIos && styles.iosButton]}
          onPress={handleClearCache}
          activeOpacity={0.8}
          accessibilityRole={isIos ? 'button' : undefined}
        >
          <Text style={styles.clearCacheButtonText} maxFontSizeMultiplier={iosMaxFont}>
            Clear Local Cache
          </Text>
        </TouchableOpacity>
      </View>

      {/* Background notifications: why push can stop while the app is closed */}
      {Platform.OS === 'android' && delivery ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Background Notifications</Text>

          <Text style={styles.explanation}>
            Lead and follow-up notifications arrive while LeadNest is closed only if your phone lets it run in the
            background.
          </Text>

          <View style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>Notifications</Text>
            <Text style={delivery.notificationsAllowed && !delivery.channelBlocked ? styles.granted : styles.notGranted}>
              {delivery.notificationsAllowed && !delivery.channelBlocked ? 'On' : 'Off'}
            </Text>
          </View>

          <View style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>Run in background (battery)</Text>
            <Text style={delivery.batteryOptimized ? styles.notGranted : styles.granted}>
              {delivery.batteryOptimized ? 'Restricted' : 'Allowed'}
            </Text>
          </View>

          {!delivery.notificationsAllowed || delivery.channelBlocked ? (
            <TouchableOpacity
              style={styles.button}
              onPress={() => void openNotificationSettings(delivery.notificationsAllowed && delivery.channelBlocked)}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>Turn On Notifications</Text>
            </TouchableOpacity>
          ) : null}

          {delivery.batteryOptimized ? (
            <TouchableOpacity
              style={styles.button}
              onPress={() => void requestUnrestrictedBattery()}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>Allow Background Activity</Text>
            </TouchableOpacity>
          ) : null}

          {delivery.hasOemPowerManager ? (
            <>
              <Text style={[styles.explanation, styles.oemHint]}>
                {delivery.manufacturer || 'This phone'} can also stop apps on its own: turn on Auto-start (or "No
                restrictions") for LeadNest.
              </Text>
              <TouchableOpacity
                style={[styles.button, styles.testOverlayButton]}
                onPress={() => void openOemBackgroundSettings()}
                activeOpacity={0.8}
              >
                <Text style={styles.testOverlayButtonText}>Open Auto-start Settings</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      ) : null}

      {/* iOS Notifications status & recovery */}
      {Platform.OS === 'ios' && iosNotificationStatus !== null ? (
        <View style={[styles.card, styles.iosCard]}>
          <Text style={styles.cardTitle} maxFontSizeMultiplier={iosSmallMaxFont}>
            Notifications
          </Text>

          <Text style={styles.explanation} maxFontSizeMultiplier={iosMaxFont}>
            Lead, follow-up, and remote call alerts require iOS notification permission to appear on your lock screen
            and banner.
          </Text>

          <View style={styles.permissionRow}>
            <Text style={styles.permissionLabel} maxFontSizeMultiplier={iosMaxFont}>
              Notifications
            </Text>
            <Text
              style={
                iosNotificationStatus === 'authorized' || iosNotificationStatus === 'provisional'
                  ? styles.granted
                  : styles.notGranted
              }
              maxFontSizeMultiplier={iosSmallMaxFont}
            >
              {IOS_NOTIFICATION_STATUS_LABELS[iosNotificationStatus]}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              iosNotificationStatus === 'authorized' || iosNotificationStatus === 'provisional'
                ? [styles.button, styles.testOverlayButton]
                : styles.button,
              styles.iosButton,
            ]}
            onPress={() => void handleIosNotificationAction()}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text
              style={
                iosNotificationStatus === 'authorized' || iosNotificationStatus === 'provisional'
                  ? styles.testOverlayButtonText
                  : styles.buttonText
              }
              maxFontSizeMultiplier={iosMaxFont}
            >
              {iosNotificationStatus === 'not_determined' ? 'Enable Notifications' : 'Open Settings'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {Platform.OS === 'android' ? (
        <>
          {/* Android call permissions and floating overlay controls */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Call Permissions</Text>

            <Text style={styles.explanation}>
              LeadNest needs these permissions to track and record calls for
              CRM purposes.
            </Text>

            {Object.entries(PERMISSION_LABELS).map(([key, label]) => (
              <View key={key} style={styles.permissionRow}>
                <Text style={styles.permissionLabel}>{label}</Text>
                <Text style={permissionGrants[key] ? styles.granted : styles.notGranted}>
                  {permissionGrants[key] ? 'Granted' : 'Not granted'}
                </Text>
              </View>
            ))}

            <TouchableOpacity style={styles.button} onPress={handleGrantAll} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Grant Permissions</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Over-Screen (Truecaller-Style)</Text>

            <Text style={styles.explanation}>
              Enables instant caller details and quick lead registration directly over other apps during incoming and outgoing calls.
            </Text>

            <View style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>Display Over Other Apps</Text>
              <Text style={overlayGranted ? styles.granted : styles.notGranted}>
                {overlayGranted ? 'Granted' : 'Not granted'}
              </Text>
            </View>

            {!overlayGranted && (
              <TouchableOpacity style={styles.button} onPress={handleGrantOverlay} activeOpacity={0.8}>
                <Text style={styles.buttonText}>Grant Overlay Permission</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.button, styles.testOverlayButton]}
              onPress={handleTestOverlay}
              activeOpacity={0.8}
            >
              <Text style={styles.testOverlayButtonText}>Preview / Test Over-Screen</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 10, fontWeight: '900', color: '#8992A5', letterSpacing: 1, marginBottom: 8, paddingHorizontal: 4, textTransform: 'uppercase' },
  explanation: { fontSize: 12, color: '#74819A', marginBottom: 13, lineHeight: 19 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#DCE3F2', borderLeftWidth: 3, borderLeftColor: '#596AF0', shadowColor: '#24366B', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.045, shadowRadius: 7, elevation: 2 },
  cardTitle: { fontSize: 11, fontWeight: '900', color: '#3447C5', marginBottom: 10, letterSpacing: 1, textTransform: 'uppercase' },
  permissionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#EDF0F7' },
  permissionLabel: { flex: 1, fontSize: 12, color: '#3F4B63', paddingRight: 8, fontWeight: '600' },
  granted: { fontSize: 10, color: '#128451', fontWeight: '800', backgroundColor: '#E7F7EF', paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden', borderRadius: 12 },
  notGranted: { fontSize: 10, color: '#8791A5', fontWeight: '700', backgroundColor: '#F1F3F7', paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden', borderRadius: 12 },
  cacheCountText: { fontSize: 12, color: '#4054D6', fontWeight: '900', backgroundColor: '#EEF0FF', paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden', borderRadius: 10 },
  button: { backgroundColor: '#596AF0', borderRadius: 11, paddingVertical: 13, alignItems: 'center', marginTop: 14, borderWidth: 1, borderColor: '#4D5FDF', shadowColor: '#596AF0', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.16, shadowRadius: 5, elevation: 2 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, letterSpacing: 0.35 },
  clearCacheButton: { backgroundColor: '#FFF1F1', borderColor: '#F2CACA', marginTop: 14, shadowOpacity: 0 },
  clearCacheButtonText: { color: '#C93636', fontWeight: '800', fontSize: 12 },
  testOverlayButton: { backgroundColor: '#EEF0FF', borderColor: '#D4DAFF', marginTop: 10, shadowOpacity: 0 },
  testOverlayButtonText: { color: '#4054D6', fontWeight: '800', fontSize: 12 },
  oemHint: { marginTop: 12, marginBottom: 0 },
  iosContainer: { padding: 12, gap: 12 },
  iosCard: {
    marginBottom: 0,
    shadowColor: '#1E293B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  iosButton: { minHeight: 44, justifyContent: 'center' },
  iosTabularNums: { fontVariant: ['tabular-nums'] },
});
