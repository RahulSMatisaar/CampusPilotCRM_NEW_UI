import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dialerService } from '../../calling/services/dialerService';
import { CacheManager } from '../../../services/cache';
import { showToast } from '../../../components/Toast';
import OverlayPermissionModal from '../../calling/components/OverlayPermissionModal';

const PERMISSION_LABELS: Record<string, string> = {
  'android.permission.READ_PHONE_STATE': 'Read phone state',
  'android.permission.READ_PHONE_NUMBERS': 'Read phone numbers',
  'android.permission.CALL_PHONE': 'Make calls',
  'android.permission.ANSWER_PHONE_CALLS': 'Answer calls',
  'android.permission.READ_CALL_LOG': 'Read call log',
  'android.permission.READ_MEDIA_AUDIO': 'Access audio files',
  'android.permission.READ_EXTERNAL_STORAGE': 'Access storage',
};

export default function SettingsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [permissionGrants, setPermissionGrants] = useState<Record<string, boolean>>({});
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cacheCount, setCacheCount] = useState<number>(0);
  const [modalConfig, setModalConfig] = useState<{
    visible: boolean;
    type: 'call' | 'overlay' | null;
  }>({ visible: false, type: null });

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

  const handleGrantAll = () => {
    setModalConfig({ visible: true, type: 'call' });
  };

  const handleGrantOverlay = () => {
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

  const handleAllowModal = async () => {
    const currentType = modalConfig.type;
    setModalConfig({ visible: false, type: null });
    if (currentType === 'call') {
      setLoading(true);
      try {
        const grants = await dialerService.requestCallPermissions();
        setPermissionGrants(grants);
      } finally {
        setLoading(false);
      }
    } else if (currentType === 'overlay') {
      try {
        await dialerService.requestOverlayPermission();
      } catch {
        showToast('Failed to open overlay settings');
      }
    }
  };

  const handleDenyModal = () => {
    setModalConfig({ visible: false, type: null });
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
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.leftSection}>
          {navigation?.openDrawer && (
            <TouchableOpacity
              style={styles.menuButton}
              activeOpacity={0.8}
              onPress={() => navigation.openDrawer()}
            >
              <MaterialIcons
                name="menu"
                size={21}
                color="#252A3A"
              />
            </TouchableOpacity>
          )}

          <View style={styles.titleContainer}>
            <Text style={styles.title}>Settings</Text>
            <Text style={styles.subtitle}>Permissions & Local Cache</Text>
          </View>
        </View>
      </View>

      <ScrollView style={styles.scrollContainer} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 20 }]}>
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
      </ScrollView>

      <OverlayPermissionModal
        visible={modalConfig.visible}
        title={
          modalConfig.type === 'call'
            ? 'Allow LeadNest to access Phone & Calls?'
            : 'Allow LeadNest to display over other apps?'
        }
        description={
          modalConfig.type === 'call'
            ? 'LeadNest needs phone and call tracking permissions to detect calls, sync call duration, and track lead recordings.'
            : 'To show caller details and quick-save leads during calls (like Truecaller), LeadNest needs permission to display over other apps.'
        }
        allowText={modalConfig.type === 'call' ? 'Allow' : 'Continue to Settings'}
        denyText="Don't allow"
        badgeIcon={modalConfig.type === 'call' ? 'call' : 'layers'}
        onAllow={handleAllowModal}
        onDeny={handleDenyModal}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#F4F5FA',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: '#ECEEF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    marginLeft: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222738',
  },
  subtitle: {
    fontSize: 10,
    color: '#7B8190',
    marginTop: 2,
  },
  scrollContainer: {
    flex: 1,
  },
  content: {
    padding: 16,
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
