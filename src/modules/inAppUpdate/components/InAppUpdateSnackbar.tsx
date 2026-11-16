import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../../theme/colors';

interface InAppUpdateSnackbarProps {
  visible: boolean;
  isDownloading: boolean;
  downloadPercent: number;
  isDownloaded: boolean;
  errorMessage?: string | null;
  onInstall: () => void;
  onDismiss: () => void;
}

export const InAppUpdateSnackbar: React.FC<InAppUpdateSnackbarProps> = ({
  visible,
  isDownloading,
  downloadPercent,
  isDownloaded,
  errorMessage,
  onInstall,
  onDismiss,
}) => {
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  return (
    <View style={[styles.wrapper, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
      <View style={styles.container}>
        {/* Status Icon */}
        <View style={styles.iconBox}>
          {isDownloaded ? (
            <MaterialCommunityIcons
              name="check-circle"
              size={24}
              color={colors.success}
            />
          ) : isDownloading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : errorMessage ? (
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={24}
              color={colors.error}
            />
          ) : (
            <MaterialCommunityIcons
              name="cloud-download"
              size={24}
              color={colors.primary}
            />
          )}
        </View>

        {/* Content text & progress bar */}
        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={1}>
            {isDownloaded
              ? 'Update ready to install'
              : isDownloading
              ? `Downloading update (${downloadPercent}%)`
              : errorMessage
              ? 'Update issue'
              : 'App update available'}
          </Text>

          {isDownloading ? (
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.min(100, Math.max(0, downloadPercent))}%` },
                ]}
              />
            </View>
          ) : (
            <Text style={styles.subtitle} numberOfLines={1}>
              {isDownloaded
                ? 'Restart LeadNest to complete setup'
                : errorMessage
                ? errorMessage
                : 'Background download'}
            </Text>
          )}
        </View>

        {/* Action Button */}
        {isDownloaded && (
          <TouchableOpacity
            style={styles.installButton}
            onPress={onInstall}
            activeOpacity={0.8}
          >
            <Text style={styles.installButtonText}>Install Now</Text>
          </TouchableOpacity>
        )}

        {/* Dismiss Button */}
        {!isDownloading && (
          <TouchableOpacity
            style={styles.dismissButton}
            onPress={onDismiss}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name="close"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 500,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  iconBox: {
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: '#334155',
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  installButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 4,
    marginRight: 4,
  },
  installButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dismissButton: {
    padding: 4,
    marginLeft: 4,
  },
});
