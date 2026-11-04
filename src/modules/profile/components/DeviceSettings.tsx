import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { dialerService } from '../../calling/services/dialerService';
import { CacheManager } from '../../../services/cache';
import { showToast } from '../../../components/Toast';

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

  const refreshStatus = useCallback(async () => {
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

  return (
    <View>
      <Text style={styles.sectionTitle}>Settings</Text>
      {/* Storage & Cache */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Storage & Cache</Text>
        <Text style={styles.explanation}>
          Locally cached metadata and lead lists provide instant app loading and offline resilience.
        </Text>

        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Cached Items</Text>
          <Text style={styles.cacheCountText}>
            {cacheCount} {cacheCount === 1 ? 'item' : 'items'}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, styles.clearCacheButton]}
          onPress={handleClearCache}
          activeOpacity={0.8}
        >
          <Text style={styles.clearCacheButtonText}>Clear Local Cache</Text>
        </TouchableOpacity>
      </View>

      {/* Call Permissions */}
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

      {/* Call Over-Screen (Truecaller-style) */}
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
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 0.7,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  explanation: {
    fontSize: 13,
    color: '#555',
    marginBottom: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
  },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F3F4F6',
  },
  permissionLabel: {
    fontSize: 13,
    color: '#374151',
  },
  granted: {
    fontSize: 13,
    color: '#16A34A',
    fontWeight: '600',
  },
  notGranted: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  cacheCountText: {
    fontSize: 13,
    color: '#596AF0',
    fontWeight: '700',
  },
  button: {
    backgroundColor: '#596AF0',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },
  clearCacheButton: {
    backgroundColor: '#DC2626',
    marginTop: 12,
  },
  clearCacheButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  testOverlayButton: {
    backgroundColor: '#10B981',
    marginTop: 10,
  },
  testOverlayButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});
