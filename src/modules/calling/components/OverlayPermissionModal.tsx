import React from 'react';
import {
  Platform,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  Image,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { colors } from '../../../theme/colors';

export interface OverlayPermissionModalProps {
  visible: boolean;
  onAllow: () => void;
  onDeny: () => void;
  title?: string;
  description?: string;
  allowText?: string;
  denyText?: string;
  badgeIcon?: string;
}

export default function OverlayPermissionModal({
  visible,
  onAllow,
  onDeny,
  title = 'Allow LeadNest to display over other apps?',
  description = 'To identify incoming callers and quick-save leads during phone calls (like Truecaller), LeadNest needs permission to display over other apps.',
  allowText = 'Continue to Settings',
  denyText = "Don't allow",
  badgeIcon = 'layers',
}: OverlayPermissionModalProps) {
  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={onDeny}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onDeny}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.dialogCard}>
              {/* APP ICON WITH BADGE (Matches Android System Permission Dialog) */}
              <View style={styles.iconContainer}>
                <Image
                  source={require('../../../../assets/appicon.png')}
                  style={styles.appIcon}
                  resizeMode="contain"
                />
                <View style={styles.badgeWrapper}>
                  <MaterialIcons name={badgeIcon as any} size={13} color="#FFFFFF" />
                </View>
              </View>

              {/* TITLE */}
              <Text style={styles.titleText}>{title}</Text>

              {/* DESCRIPTION */}
              <Text style={styles.descriptionText}>{description}</Text>

              {/* ACTIONS (Native Material 3 Stacked Pill Buttons) */}
              <View style={styles.buttonStack}>
                <TouchableOpacity
                  style={styles.allowButton}
                  activeOpacity={0.8}
                  onPress={onAllow}
                >
                  <Text style={styles.allowButtonText}>{allowText}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.denyButton}
                  activeOpacity={0.7}
                  onPress={onDeny}
                >
                  <Text style={styles.denyButtonText}>{denyText}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingTop: 26,
    paddingBottom: 22,
    paddingHorizontal: 24,
    alignItems: 'center',
    elevation: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 18,
  },
  appIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  badgeWrapper: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: colors.primary,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 3,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.2,
          shadowRadius: 3,
        }
      : null),
  },
  titleText: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    lineHeight: 25,
    marginBottom: 10,
  },
  descriptionText: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  buttonStack: {
    width: '100%',
    gap: 10,
  },
  allowButton: {
    width: '100%',
    height: 48,
    backgroundColor: colors.primary,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  allowButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  denyButton: {
    width: '100%',
    height: 44,
    backgroundColor: '#F3F4F6',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  denyButtonText: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '600',
  },
});

export { OverlayPermissionModal as AppPermissionModal };
