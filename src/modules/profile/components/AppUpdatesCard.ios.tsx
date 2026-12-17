import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Constants from 'expo-constants';

import appJson from '../../../../app.json';

interface AppStoreResult {
  bundleId?: string;
  version?: string;
  trackViewUrl?: string;
}

type CheckStatus = 'checking' | 'available' | 'current' | 'not-listed' | 'error';

const INSTALLED_VERSION =
  Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? appJson.expo?.version ?? '1.0.0';
const APP_BUNDLE_ID =
  Constants.expoConfig?.ios?.bundleIdentifier ?? appJson.expo.ios.bundleIdentifier;

function compareVersions(installed: string, store: string): number {
  const installedParts = installed.split(/[.+-]/).map(part => Number(part) || 0);
  const storeParts = store.split(/[.+-]/).map(part => Number(part) || 0);
  const length = Math.max(installedParts.length, storeParts.length);

  for (let index = 0; index < length; index += 1) {
    const installedPart = installedParts[index] ?? 0;
    const storePart = storeParts[index] ?? 0;
    if (storePart > installedPart) return 1;
    if (storePart < installedPart) return -1;
  }

  return 0;
}

function isAppStoreUrl(value?: string): value is string {
  return Boolean(
    value?.startsWith('https://apps.apple.com/') ||
    value?.startsWith('https://itunes.apple.com/'),
  );
}

export default function AppUpdatesCard() {
  const [status, setStatus] = useState<CheckStatus>('checking');
  const [storeVersion, setStoreVersion] = useState<string | null>(null);
  const [storeUrl, setStoreUrl] = useState<string | null>(null);

  const checkForUpdates = useCallback(async () => {
    setStatus('checking');
    setStoreVersion(null);
    setStoreUrl(null);

    try {
      const response = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent('LeadNest')}&entity=software&limit=50`,
      );
      if (!response.ok) throw new Error('App Store search failed');

      const payload = await response.json();
      const results: AppStoreResult[] = Array.isArray(payload?.results) ? payload.results : [];
      const listing = results.find(result => result.bundleId === APP_BUNDLE_ID);
      if (!listing?.version || !isAppStoreUrl(listing.trackViewUrl)) {
        setStatus('not-listed');
        return;
      }

      setStoreVersion(listing.version);
      setStoreUrl(listing.trackViewUrl);
      setStatus(compareVersions(INSTALLED_VERSION, listing.version) > 0 ? 'available' : 'current');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void checkForUpdates();
  }, [checkForUpdates]);

  const openAppStore = async () => {
    if (!storeUrl) return;
    try {
      await Linking.openURL(storeUrl);
    } catch {
      setStatus('error');
    }
  };

  const statusLabel =
    status === 'checking'
      ? 'Checking App Store…'
      : status === 'available'
        ? `Version ${storeVersion} is available`
        : status === 'current'
          ? 'Up to date'
          : status === 'not-listed'
            ? 'App Store listing not found'
            : 'Unable to check right now';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>APP UPDATES</Text>
        <MaterialCommunityIcons name="apple" size={18} color="#596AF0" />
      </View>

      <View style={styles.body}>
        <View style={styles.infoRow}>
          <Text style={styles.label}>Installed Version</Text>
          <Text style={styles.value}>v{INSTALLED_VERSION}</Text>
        </View>
        {storeVersion ? (
          <View style={styles.infoRow}>
            <Text style={styles.label}>App Store Version</Text>
            <Text style={styles.value}>v{storeVersion}</Text>
          </View>
        ) : null}

        <View style={styles.statusRow} accessibilityLiveRegion="polite">
          {status === 'checking' ? <ActivityIndicator size="small" color="#596AF0" /> : null}
          <Text style={[styles.status, status === 'available' && styles.updateAvailable]}>
            {statusLabel}
          </Text>
        </View>

        {status === 'available' ? (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => void openAppStore()}
            accessibilityRole="button"
            accessibilityLabel="Open LeadNest in the App Store to update"
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="open-in-new" size={17} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>View in App Store</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => void checkForUpdates()}
            disabled={status === 'checking'}
            accessibilityRole="button"
            accessibilityLabel="Check for App Store updates"
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="refresh" size={17} color="#4054D6" />
            <Text style={styles.secondaryButtonText}>Check for Updates</Text>
          </TouchableOpacity>
        )}

        {status === 'not-listed' ? (
          <Text style={styles.note}>
            Updates will be available here after LeadNest is published on the App Store.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    marginBottom: 14,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 0.9, color: '#4B5263' },
  body: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 16 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  label: { fontSize: 13, color: '#5B6475' },
  value: { fontSize: 13, fontWeight: '700', color: '#252A3A' },
  statusRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10 },
  status: { fontSize: 13, fontWeight: '600', color: '#475467' },
  updateAvailable: { color: '#B45309' },
  primaryButton: {
    minHeight: 46,
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: '#596AF0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryButton: {
    minHeight: 44,
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D4DAFF',
    backgroundColor: '#F7F8FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonText: { color: '#4054D6', fontSize: 14, fontWeight: '700' },
  note: { marginTop: 10, color: '#667085', fontSize: 12, lineHeight: 18 },
});
