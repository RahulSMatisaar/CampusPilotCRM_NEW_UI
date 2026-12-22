import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { showToast } from '../../../components/Toast';

interface AppStoreResult {
  bundleId?: string;
  version?: string;
  trackId?: number;
  trackViewUrl?: string;
}

interface ItunesLookupResponse {
  resultCount?: number;
  results?: AppStoreResult[];
}

interface AppStoreListing {
  version: string;
  trackId: number | null;
  webUrl: string | null;
}

type CheckStatus = 'checking' | 'available' | 'current' | 'not-listed' | 'error';

const IOS_MAX_FONT = 1.25;
const IOS_SMALL_MAX_FONT = 1.2;
const REQUEST_TIMEOUT_MS = 10_000;

const INSTALLED_VERSION =
  Constants.nativeAppVersion?.trim() ||
  Constants.expoConfig?.version?.trim() ||
  appJson.expo?.version?.trim() ||
  '1.0.0';

const APP_BUNDLE_ID =
  Constants.expoConfig?.ios?.bundleIdentifier?.trim() ||
  appJson.expo?.ios?.bundleIdentifier?.trim() ||
  'com.matisaar.campuspilotcrm';

function parseVersionSegments(version: string): number[] {
  const core = version.trim().replace(/^v/i, '').split(/[+-]/)[0] ?? '';
  if (!core) return [0];

  return core.split('.').map(segment => {
    const match = segment.trim().match(/^\d+/);
    return match ? Number(match[0]) : 0;
  });
}

function compareVersions(installed: string, store: string): number {
  const installedParts = parseVersionSegments(installed);
  const storeParts = parseVersionSegments(store);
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

async function fetchItunesLookup(
  url: string,
  bundleId: string,
  signal: AbortSignal,
): Promise<AppStoreListing | null> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`App Store lookup failed (${response.status})`);
  }

  const payload = (await response.json()) as ItunesLookupResponse;
  const results = Array.isArray(payload?.results) ? payload.results : [];
  const listing = results.find(
    item =>
      item?.bundleId === bundleId &&
      typeof item?.version === 'string' &&
      item.version.trim().length > 0,
  );

  if (!listing?.version) {
    return null;
  }

  const trackId =
    typeof listing.trackId === 'number' &&
    Number.isFinite(listing.trackId) &&
    listing.trackId > 0
      ? listing.trackId
      : null;

  const webUrl = isAppStoreUrl(listing.trackViewUrl)
    ? listing.trackViewUrl
    : trackId
      ? `https://apps.apple.com/app/id${trackId}`
      : null;

  if (!trackId && !webUrl) {
    return null;
  }

  return {
    version: listing.version.trim().replace(/^v/i, ''),
    trackId,
    webUrl,
  };
}

async function lookupAppStoreListing(
  bundleId: string,
  signal: AbortSignal,
): Promise<AppStoreListing | null> {
  const timestamp = Date.now();
  const baseQuery = `bundleId=${encodeURIComponent(bundleId)}&_t=${timestamp}`;

  const globalListing = await fetchItunesLookup(
    `https://itunes.apple.com/lookup?${baseQuery}`,
    bundleId,
    signal,
  );
  if (globalListing) {
    return globalListing;
  }

  return fetchItunesLookup(
    `https://itunes.apple.com/lookup?${baseQuery}&country=in`,
    bundleId,
    signal,
  );
}

export default function AppUpdatesCard() {
  const [status, setStatus] = useState<CheckStatus>('checking');
  const [storeVersion, setStoreVersion] = useState<string | null>(null);
  const [storeTrackId, setStoreTrackId] = useState<number | null>(null);
  const [storeUrl, setStoreUrl] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeAbortRef.current?.abort();
    };
  }, []);

  const checkForUpdates = useCallback(async (isManual = false) => {
    activeAbortRef.current?.abort();

    const controller = new AbortController();
    activeAbortRef.current = controller;

    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    setStatus('checking');
    setFeedbackMessage(null);
    setStoreVersion(null);
    setStoreTrackId(null);
    setStoreUrl(null);

    try {
      const listing = await lookupAppStoreListing(APP_BUNDLE_ID, controller.signal);
      if (!isMountedRef.current || controller.signal.aborted) {
        return;
      }

      if (!listing) {
        setStatus('not-listed');
        if (isManual) {
          showToast('Not published on the App Store yet');
        }
        return;
      }

      setStoreVersion(listing.version);
      setStoreTrackId(listing.trackId);
      setStoreUrl(listing.webUrl);

      const hasUpdate = compareVersions(INSTALLED_VERSION, listing.version) > 0;
      setStatus(hasUpdate ? 'available' : 'current');

      if (isManual) {
        showToast(
          hasUpdate
            ? `Version ${listing.version} is available on the App Store`
            : "You're using the latest version",
        );
      }
    } catch {
      if (!isMountedRef.current) {
        return;
      }
      if (controller.signal.aborted && !timedOut) {
        return;
      }

      const errorText = timedOut
        ? 'App Store check timed out. Please try again.'
        : 'Unable to reach the App Store right now.';
      setStatus('error');
      setFeedbackMessage(errorText);

      if (isManual) {
        showToast(errorText);
      }
    } finally {
      clearTimeout(timeoutId);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void checkForUpdates(false);
  }, [checkForUpdates]);

  const openAppStore = useCallback(async () => {
    const primaryUrl = storeTrackId
      ? `itms-apps://apps.apple.com/app/id${storeTrackId}`
      : null;
    const fallbackUrl = storeUrl;

    if (!primaryUrl && !fallbackUrl) {
      return;
    }

    setFeedbackMessage(null);

    if (primaryUrl) {
      try {
        await Linking.openURL(primaryUrl);
        return;
      } catch {
        // Simulator and restricted devices cannot open itms-apps://; fall back to https://
      }
    }

    if (fallbackUrl) {
      try {
        await Linking.openURL(fallbackUrl);
        return;
      } catch {
        // Handled below without discarding the fetched store listing state
      }
    }

    const message = 'Unable to open the App Store on this device.';
    setFeedbackMessage(message);
    showToast(message);
  }, [storeTrackId, storeUrl]);

  const statusMeta = (() => {
    switch (status) {
      case 'checking':
        return {
          label: 'Checking App Store…',
          color: '#2F4AA6',
          icon: null,
        };
      case 'available':
        return {
          label: `Version ${storeVersion} is available`,
          color: '#B45309',
          icon: 'arrow-up-circle-outline' as const,
        };
      case 'current':
        return {
          label: 'Up to date',
          color: '#16A34A',
          icon: 'check-circle-outline' as const,
        };
      case 'not-listed':
        return {
          label: 'Not published on the App Store yet',
          color: '#64748B',
          icon: 'information-outline' as const,
        };
      case 'error':
        return {
          label: 'Unable to check right now',
          color: '#DC2626',
          icon: 'alert-circle-outline' as const,
        };
    }
  })();

  const isUpdateAvailable = status === 'available' && Boolean(storeTrackId || storeUrl);

  return (
    <View style={[styles.card, styles.iosCardShadow]}>
      <View style={styles.header}>
        <Text style={styles.title} maxFontSizeMultiplier={IOS_SMALL_MAX_FONT}>
          APP UPDATES
        </Text>
        <MaterialCommunityIcons name="apple" size={18} color="#2F4AA6" />
      </View>

      <View style={styles.body}>
        <View style={styles.infoRow}>
          <Text style={styles.label} maxFontSizeMultiplier={IOS_MAX_FONT}>
            Installed Version
          </Text>
          <Text
            style={[styles.value, styles.tabularNums]}
            numberOfLines={1}
            maxFontSizeMultiplier={IOS_MAX_FONT}
          >
            v{INSTALLED_VERSION}
          </Text>
        </View>

        {storeVersion ? (
          <View style={styles.infoRow}>
            <Text style={styles.label} maxFontSizeMultiplier={IOS_MAX_FONT}>
              App Store Version
            </Text>
            <Text
              style={[styles.value, styles.tabularNums]}
              numberOfLines={1}
              maxFontSizeMultiplier={IOS_MAX_FONT}
            >
              v{storeVersion}
            </Text>
          </View>
        ) : null}

        <View style={styles.statusRow} accessibilityLiveRegion="polite">
          {status === 'checking' ? (
            <ActivityIndicator size="small" color="#2F4AA6" />
          ) : statusMeta.icon ? (
            <MaterialCommunityIcons
              name={statusMeta.icon}
              size={17}
              color={statusMeta.color}
            />
          ) : null}
          <Text
            style={[styles.status, { color: statusMeta.color }]}
            maxFontSizeMultiplier={IOS_MAX_FONT}
          >
            {statusMeta.label}
          </Text>
        </View>

        <View style={styles.actionsWrap}>
          {isUpdateAvailable ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => void openAppStore()}
              accessibilityRole="button"
              accessibilityLabel="Open LeadNest in the App Store to update"
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="open-in-new" size={17} color="#FFFFFF" />
              <Text
                style={styles.primaryButtonText}
                maxFontSizeMultiplier={IOS_MAX_FONT}
              >
                View in App Store
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[
              isUpdateAvailable ? styles.secondaryButton : styles.primaryButton,
              status === 'checking' && styles.buttonDisabled,
            ]}
            onPress={() => void checkForUpdates(true)}
            disabled={status === 'checking'}
            accessibilityRole="button"
            accessibilityLabel="Check for App Store updates"
            accessibilityState={{
              disabled: status === 'checking',
              busy: status === 'checking',
            }}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons
              name="refresh"
              size={17}
              color={isUpdateAvailable ? '#2F4AA6' : '#FFFFFF'}
            />
            <Text
              style={
                isUpdateAvailable
                  ? styles.secondaryButtonText
                  : styles.primaryButtonText
              }
              maxFontSizeMultiplier={IOS_MAX_FONT}
            >
              {status === 'checking' ? 'Checking App Store…' : 'Check for Updates'}
            </Text>
          </TouchableOpacity>
        </View>

        {status === 'not-listed' ? (
          <View style={styles.noteBox}>
            <MaterialCommunityIcons
              name="information-outline"
              size={16}
              color="#64748B"
            />
            <Text style={styles.note} maxFontSizeMultiplier={IOS_SMALL_MAX_FONT}>
              Updates will be available here once LeadNest is published on the App Store.
            </Text>
          </View>
        ) : null}

        {feedbackMessage ? (
          <View style={styles.errorBox}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={16}
              color="#DC2626"
            />
            <Text
              style={styles.errorText}
              maxFontSizeMultiplier={IOS_SMALL_MAX_FONT}
            >
              {feedbackMessage}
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
  },
  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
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
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  label: {
    fontSize: 13,
    color: '#5B6475',
    flexShrink: 0,
  },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  statusRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
  },
  status: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '600',
  },
  actionsWrap: {
    gap: 8,
    marginTop: 8,
  },
  primaryButton: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#2F4AA6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C9D4F5',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  secondaryButtonText: {
    color: '#2F4AA6',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  noteBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  note: {
    flex: 1,
    minWidth: 0,
    color: '#475569',
    fontSize: 12,
    lineHeight: 17,
  },
  errorBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: {
    flex: 1,
    minWidth: 0,
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
});
