import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';

import appJson from '../../../../app.json';
import { showToast } from '../../../components/Toast';
import {
  inAppUpdateService,
  UpdateAvailability,
  type AppVersionInfo,
  type InAppUpdateUiState,
} from '../../inAppUpdate';

const FALLBACK_VERSION =
  Constants.expoConfig?.version ??
  Constants.nativeAppVersion ??
  appJson.expo?.version ??
  '1.0.0';

const getPriorityMeta = (priority?: number) => {
  if (priority === undefined || priority === null || priority < 0) return null;
  if (priority >= 4) {
    return { text: `Priority ${priority}/5 (Mandatory)`, color: '#DC2626', bg: '#FEE2E2' };
  }
  if (priority >= 2) {
    return { text: `Priority ${priority}/5 (Flexible)`, color: '#2F4AA6', bg: '#EEF2FD' };
  }
  return { text: `Priority ${priority}/5 (Optional)`, color: '#16A34A', bg: '#DCFCE7' };
};

export default function AppUpdatesCard() {
  const [updateUiState, setUpdateUiState] = useState<InAppUpdateUiState>(() =>
    inAppUpdateService.getState(),
  );
  const [appVersionInfo, setAppVersionInfo] = useState<AppVersionInfo | null>(null);
  const [manualMessage, setManualMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = inAppUpdateService.subscribeState(nextState => {
      setUpdateUiState(nextState);
      if (nextState.manualCheckMessage) {
        setManualMessage(nextState.manualCheckMessage);
      }
    });

    void inAppUpdateService.getAppVersionInfo().then(setAppVersionInfo);

    return () => {
      unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void inAppUpdateService.getAppVersionInfo().then(setAppVersionInfo);
    }, []),
  );

  const handleCheckForUpdates = async () => {
    setManualMessage(null);
    try {
      const response = await inAppUpdateService.checkUpdateManual();
      setManualMessage(response.message);
      if (!response.isAvailable && !response.info?.error) {
        showToast("You're using the latest version");
      }
    } catch (e: any) {
      setManualMessage(e?.message ?? 'Failed to check for updates');
    }
  };

  const handleStartFlexibleDownload = async () => {
    setManualMessage('Starting background download...');
    await inAppUpdateService.startFlexibleUpdate();
  };

  const handleCompleteUpdate = async () => {
    await inAppUpdateService.completeUpdate();
  };

  const isUpdateAvailable =
    updateUiState.updateInfo?.updateAvailability === UpdateAvailability.AVAILABLE;

  const statusText = updateUiState.isDownloaded
    ? 'Ready to install'
    : updateUiState.isDownloading
      ? `Downloading ${updateUiState.downloadPercent}%`
      : isUpdateAvailable
        ? 'Update available'
        : 'Up to date';

  const statusColor = updateUiState.isDownloaded
    ? '#16A34A'
    : updateUiState.isDownloading
      ? '#2F4AA6'
      : isUpdateAvailable
        ? '#D97706'
        : '#16A34A';

  const priorityMeta = getPriorityMeta(updateUiState.updateInfo?.updatePriority);
  const isErrorMsg = Boolean(
    manualMessage &&
      (manualMessage.toLowerCase().includes('fail') ||
        manualMessage.toLowerCase().includes('unreachable')),
  );
  const hasPrimaryAction =
    updateUiState.isDownloaded || (isUpdateAvailable && !updateUiState.isDownloading);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>APP UPDATES</Text>
        <MaterialCommunityIcons name="cloud-sync-outline" size={16} color="#9AA1B1" />
      </View>

      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.label}>Installed Version</Text>
          <Text style={styles.value}>
            v{appVersionInfo?.versionName ?? FALLBACK_VERSION}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Version Code</Text>
          <Text style={styles.value}>
            {appVersionInfo?.versionCode !== undefined
              ? `Build #${appVersionInfo.versionCode}`
              : '—'}
          </Text>
        </View>

        <View style={[styles.row, !priorityMeta && styles.rowLast]}>
          <Text style={styles.label}>Update Status</Text>
          <Text style={[styles.value, { color: statusColor }]}>{statusText}</Text>
        </View>

        {priorityMeta ? (
          <View style={[styles.row, styles.rowLast]}>
            <Text style={styles.label}>Priority</Text>
            <View style={[styles.priorityPill, { backgroundColor: priorityMeta.bg }]}>
              <MaterialCommunityIcons
                name="flag-outline"
                size={13}
                color={priorityMeta.color}
              />
              <Text style={[styles.priorityText, { color: priorityMeta.color }]}>
                {priorityMeta.text}
              </Text>
            </View>
          </View>
        ) : null}

        {updateUiState.isDownloading ? (
          <View style={styles.progressSection}>
            <View style={styles.progressTextRow}>
              <Text style={styles.progressLabel}>Downloading update…</Text>
              <Text style={styles.progressPercent}>{updateUiState.downloadPercent}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.max(0, Math.min(100, updateUiState.downloadPercent))}%`,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}

        {updateUiState.isDownloaded ? (
          <View style={styles.downloadedBanner}>
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={18}
              color="#16A34A"
            />
            <View style={styles.bannerTextWrap}>
              <Text style={styles.downloadedTitle}>Update ready to apply</Text>
              <Text style={styles.downloadedSub}>
                Downloaded and verified by Google Play.
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.actionsWrap}>
          {updateUiState.isDownloaded ? (
            <TouchableOpacity
              style={[styles.primaryBtn, styles.installBtn]}
              onPress={() => void handleCompleteUpdate()}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="restart" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Install & Restart Now</Text>
            </TouchableOpacity>
          ) : isUpdateAvailable && !updateUiState.isDownloading ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => void handleStartFlexibleDownload()}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="download" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Download Update</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[
              hasPrimaryAction ? styles.secondaryBtn : styles.primaryBtn,
              (updateUiState.isChecking || updateUiState.isDownloading) &&
                styles.btnDisabled,
            ]}
            onPress={() => void handleCheckForUpdates()}
            disabled={updateUiState.isChecking || updateUiState.isDownloading}
            activeOpacity={0.85}
          >
            {updateUiState.isChecking ? (
              <ActivityIndicator
                size="small"
                color={hasPrimaryAction ? '#2F4AA6' : '#FFFFFF'}
              />
            ) : (
              <MaterialCommunityIcons
                name="refresh"
                size={18}
                color={hasPrimaryAction ? '#2F4AA6' : '#FFFFFF'}
              />
            )}
            <Text
              style={hasPrimaryAction ? styles.secondaryBtnText : styles.primaryBtnText}
            >
              {updateUiState.isChecking
                ? 'Checking Google Play...'
                : 'Check for Updates'}
            </Text>
          </TouchableOpacity>
        </View>

        {manualMessage ? (
          <View
            style={[
              styles.messageBox,
              isErrorMsg ? styles.messageBoxError : styles.messageBoxSuccess,
            ]}
          >
            <MaterialCommunityIcons
              name={isErrorMsg ? 'alert-circle-outline' : 'check-circle-outline'}
              size={16}
              color={isErrorMsg ? '#DC2626' : '#16A34A'}
            />
            <Text
              style={[
                styles.messageText,
                { color: isErrorMsg ? '#991B1B' : '#166534' },
              ]}
            >
              {manualMessage}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    marginBottom: 14,
    overflow: 'hidden',
  },
  cardHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#4B5263',
    textTransform: 'uppercase',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  label: {
    width: 116,
    fontSize: 12.5,
    color: '#6B7385',
  },
  value: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1F2937',
  },
  priorityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressSection: {
    marginTop: 8,
    marginBottom: 4,
    gap: 6,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2F4AA6',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4AA6',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#EEF2FD',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2F4AA6',
    borderRadius: 3,
  },
  downloadedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  bannerTextWrap: {
    flex: 1,
  },
  downloadedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  downloadedSub: {
    fontSize: 11.5,
    color: '#15803D',
    marginTop: 1,
  },
  actionsWrap: {
    gap: 8,
    marginTop: 10,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#2F4AA6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  installBtn: {
    backgroundColor: '#16A34A',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C9D4F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#2F4AA6',
    fontSize: 14,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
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
});
