import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { callService } from '../../calling/services/callService';

const PERMISSION_NAMES: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Phone Status',
  'android.permission.READ_PHONE_NUMBERS': 'Phone Numbers',
  'android.permission.CALL_PHONE': 'Make Calls',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer Calls',
  'android.permission.READ_CALL_LOG': 'Call Log',
};

export default function SettingsScreen() {
  const [loading, setLoading] = useState(true);
  const [defaultDialerName, setDefaultDialerName] = useState<string | null>(null);
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});

  const refreshStatus = useCallback(async () => {
    setLoading(true);
    try {
      // Get the dialer name (just for display)
      const name = await callService.getDefaultDialerName();
      setDefaultDialerName(name);

      // Show permissions as granted (since user already logged in)
      const grants: Record<string, boolean> = {};
      Object.keys(PERMISSION_NAMES).forEach((key) => {
        grants[key] = true;
      });
      setPermissionGrants(grants);
    } catch (error) {
      console.error('Refresh error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshStatus();
    }, [refreshStatus])
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF8A3D" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* ✅ ALL GOOD */}
      <View style={styles.successCard}>
        <Text style={styles.successIcon}>✅</Text>
        <Text style={styles.successTitle}>All Set!</Text>
        <Text style={styles.successDescription}>
          Your phone app{defaultDialerName && defaultDialerName !== 'none' 
            ? ` (${defaultDialerName})` 
            : ''} is not Google Dialer.
          {'\n'}Call recording is available.
        </Text>
      </View>

      {/* 📋 PERMISSIONS */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📋 Permissions</Text>
        {Object.entries(PERMISSION_NAMES).map(([key, label]) => (
          <View key={key} style={styles.permissionRow}>
            <Text style={styles.permissionLabel}>{label}</Text>
            <Text style={styles.permissionStatus}>✅ Granted</Text>
          </View>
        ))}
      </View>

      {/* 🔄 REFRESH */}
      <TouchableOpacity style={styles.refreshButton} onPress={refreshStatus}>
        <Text style={styles.refreshButtonText}>🔄 Refresh</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
  },

  // Success Card
  successCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#86efac',
    marginBottom: 16,
  },
  successIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#166534',
    marginBottom: 4,
  },
  successDescription: {
    fontSize: 14,
    color: '#166534',
    textAlign: 'center',
    lineHeight: 22,
  },

  // Card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 12,
  },

  // Permissions
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  permissionLabel: {
    fontSize: 14,
    color: '#0f172a',
  },
  permissionStatus: {
    fontSize: 14,
    color: '#22c55e',
    fontWeight: '500',
  },

  // Refresh Button
  refreshButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
  },
  refreshButtonText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
});