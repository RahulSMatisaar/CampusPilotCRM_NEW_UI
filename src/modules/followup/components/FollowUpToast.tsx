import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = { message: string; onDismiss: () => void; duration?: number };
export default function FollowUpToast({ message, onDismiss, duration = 2600 }: Props) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, onDismiss, duration]);
  if (!message) return null;
  return <View pointerEvents="none" accessibilityRole="alert" style={styles.toast}><MaterialIcons name="check-circle" size={17} color="#fff" /><Text style={styles.text}>{message}</Text></View>;
}
const styles = StyleSheet.create({
  toast: { position: 'absolute', bottom: 75, alignSelf: 'center', backgroundColor: '#1D2939', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 8, maxWidth: '88%' },
  text: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
