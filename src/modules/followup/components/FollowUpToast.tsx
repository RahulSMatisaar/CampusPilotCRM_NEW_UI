import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = { message: string; onDismiss: () => void; duration?: number };
export default function FollowUpToast({ message, onDismiss, duration = 2600 }: Props) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, onDismiss, duration]);
  if (!message) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityRole="alert"
      style={[
        styles.toast,
        Platform.OS === 'ios' && { bottom: Math.max(75, insets.bottom + 64) },
      ]}
    >
      <MaterialIcons name="check-circle" size={17} color="#fff" />
      <Text
        style={styles.text}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {message}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: 75,
    alignSelf: 'center',
    backgroundColor: '#1D2939',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    elevation: 8,
    maxWidth: '88%',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.18,
          shadowRadius: 8,
        }
      : null),
  },
  text: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    ...(Platform.OS === 'ios' ? { flexShrink: 1 } : null),
  },
});
