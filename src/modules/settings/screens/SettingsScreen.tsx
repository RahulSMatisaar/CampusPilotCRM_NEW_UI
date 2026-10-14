import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { dialerService } from '../../calling/services/dialerService';
import { CacheManager } from '../../../services/cache';
import { showToast } from '../../../components/Toast';

const PERMISSION_LABELS: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Read phone state',
  'android.permission.READ_PHONE_NUMBERS': 'Read phone numbers',
  'android.permission.CALL_PHONE': 'Make calls',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer calls',
  'android.permission.READ_CALL_LOG': 'Read call log',
  'android.permission.READ_MEDIA_AUDIO': 'Access audio files',
  'android.permission.READ_EXTERNAL_STORAGE': 'Access storage',
};

export default function SettingsScreen() {
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Settings</Text>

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16 },
  heading: { fontSize: 20, fontWeight: '600', marginBottom: 16 },
  explanation: { fontSize: 14, color: '#555', marginBottom: 12, lineHeight: 20 },
  card: { backgroundColor: '#f5f5f5', borderRadius: 12, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  permissionLabel: { fontSize: 14, color: '#333' },
  granted: { fontSize: 14, color: 'green', fontWeight: '600' },
  notGranted: { fontSize: 14, color: '#999' },
  cacheCountText: { fontSize: 14, color: '#2563eb', fontWeight: '600' },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontWeight: '600' },
  clearCacheButton: {
    backgroundColor: '#EF4444',
    marginTop: 12,
  },
  clearCacheButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});