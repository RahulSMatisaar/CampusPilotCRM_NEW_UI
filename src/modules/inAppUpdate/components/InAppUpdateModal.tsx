import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '../../../theme/colors';

interface InAppUpdateModalProps {
  visible: boolean;
  versionCode?: number;
  onUpdate: () => void;
  onLater: () => void;
}

export const InAppUpdateModal: React.FC<InAppUpdateModalProps> = ({
  visible,
  versionCode,
  onUpdate,
  onLater,
}) => {
  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={onLater}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Badge Icon */}
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons
              name="cloud-download-outline"
              size={36}
              color={colors.primary}
            />
          </View>

          <Text style={styles.title}>Update Available</Text>

          <Text style={styles.description}>
            A new version of LeadNest {versionCode ? `(build ${versionCode})` : ''} is
            available. Update now to ensure seamless calling and the latest CRM features.
          </Text>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.laterButton}
              onPress={onLater}
              activeOpacity={0.7}
            >
              <Text style={styles.laterText}>Later</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.updateButton}
              onPress={onUpdate}
              activeOpacity={0.8}
            >
              <Text style={styles.updateText}>Update Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  laterButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  laterText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  updateButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  updateText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
});
