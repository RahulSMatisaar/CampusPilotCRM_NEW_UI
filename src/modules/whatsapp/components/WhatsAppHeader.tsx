import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { WhatsAppDispatchMode } from '../utils/whatsappDispatchPreference';

export default function WhatsAppHeader({
  navigation,
  dispatchMode,
  onToggleDispatchMode,
}: {
  navigation: any;
  dispatchMode: WhatsAppDispatchMode;
  onToggleDispatchMode: (mode: WhatsAppDispatchMode) => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <TouchableOpacity
          onPress={() => navigation.openDrawer()}
          style={styles.iconButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="menu"
            size={23}
            color="#374151"
          />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            WhatsApp
          </Text>

          <Text style={styles.subtitle}>
            Communication Center
          </Text>
        </View>
      </View>

      <View style={styles.modeToggle}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Use direct sending"
          onPress={() => onToggleDispatchMode('direct')}
          style={[styles.modeOption, dispatchMode === 'direct' && styles.modeOptionActive]}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeText, dispatchMode === 'direct' && styles.modeTextActive]}>Direct</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Use personal sending"
          onPress={() => onToggleDispatchMode('personal')}
          style={[styles.modeOption, dispatchMode === 'personal' && styles.modeOptionActive]}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeText, dispatchMode === 'personal' && styles.modeTextActive]}>Personal</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 60,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6FA',
  },

  titleContainer: {
    marginLeft: 9,
    flex: 1,
  },

  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0F3',
    borderRadius: 10,
    padding: 3,
    marginLeft: 8,
  },

  modeOption: {
    minHeight: 30,
    paddingHorizontal: 9,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modeOptionActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },

  modeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
  },

  modeTextActive: {
    color: '#128C7E',
    fontWeight: '700',
  },

  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.1,
  },

  subtitle: {
    marginTop: 1,
    fontSize: 10,
    fontWeight: '500',
    color: '#8A93A1',
  },
});