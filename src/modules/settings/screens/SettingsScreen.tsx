import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';

import { dialerService } from '../../calling/services/dialerService';

const PERMISSION_LABELS: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Read phone state',
  'android.permission.READ_PHONE_NUMBERS': 'Read phone numbers',
  'android.permission.CALL_PHONE': 'Make calls',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer calls',
  'android.permission.READ_CALL_LOG': 'Read call log',
};

export default function SettingsScreen() {
  const [isDefaultDialer, setIsDefaultDialer] = useState<boolean | null>(null);
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const result = await dialerService.isDefaultDialer();
      setIsDefaultDialer(result);
    } catch (e) {
      setIsDefaultDialer(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const handleMakeDefault = async () => {
    setLoading(true);
    try {
      const accepted = await dialerService.requestDefaultDialerRole();
      setIsDefaultDialer(accepted);
    } catch (e) {
      // user declined or an error occurred; status stays as-is
    } finally {
      setLoading(false);
    }
  };

  const handleGrantAll = async () => {
    setLoading(true);
    try {
      const grants = await dialerService.requestCallPermissions();
      setPermissionGrants(grants);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Phone & Call Permissions</Text>

      <Text style={styles.explanation}>
        CampusPilotCRM needs to become your default phone app to track and
        record calls for CRM purposes. Google's default dialer does not
        allow apps to access call recording, so this step is required for
        call tracking to work.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Default Dialer</Text>
        <Text style={styles.statusText}>
          Status: {isDefaultDialer === null ? 'Checking…' : isDefaultDialer ? 'Active' : 'Not set'}
        </Text>

        {!isDefaultDialer && (
          <TouchableOpacity style={styles.button} onPress={handleMakeDefault} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Make CampusPilotCRM my default phone app</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Call Permissions</Text>

        {Object.entries(PERMISSION_LABELS).map(([key, label]) => (
          <View key={key} style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>{label}</Text>
            <Text style={permissionGrants[key] ? styles.granted : styles.notGranted}>
              {permissionGrants[key] ? 'Granted' : 'Not granted'}
            </Text>
          </View>
        ))}

        <TouchableOpacity style={styles.button} onPress={handleGrantAll} disabled={loading}>
          <Text style={styles.buttonText}>Grant Permissions</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16 },
  heading: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  explanation: { fontSize: 14, color: '#555', marginBottom: 20, lineHeight: 20 },
  card: { backgroundColor: '#f5f5f5', borderRadius: 12, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  statusText: { fontSize: 14, color: '#333', marginBottom: 12 },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  permissionLabel: { fontSize: 14, color: '#333' },
  granted: { fontSize: 14, color: 'green', fontWeight: '600' },
  notGranted: { fontSize: 14, color: '#999' },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontWeight: '600' },
});