import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import AppHeader from '../../../components/AppHeader';
import { useRole } from '../../../roles/useRole';

// Placeholder until the reports APIs are ready.
export default function ReportsScreen() {
  const isCounselor = useRole() === 'counselor';

  return (
    <View style={styles.container}>
      <AppHeader title="Reports" subtitle={isCounselor ? 'Your performance' : 'Team performance'} />
      <View style={[styles.body, Platform.OS === 'ios' && styles.iosBody]}>
        <View style={styles.iconCircle}>
          <MaterialIcons name="analytics" size={30} color="#596AF0" />
        </View>
        <Text
          style={styles.title}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Reports are coming soon
        </Text>
        <Text
          style={styles.text}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          We are working on the performance reports. They will show up here as soon as they are ready.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  iosBody: { paddingBottom: 16 },
  iconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#F0F3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 17, fontWeight: '700', color: '#222738', marginBottom: 6 },
  text: { fontSize: 13, color: '#7B8498', textAlign: 'center', lineHeight: 19 },
});
