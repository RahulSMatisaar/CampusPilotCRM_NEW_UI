import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import AppHeader from './AppHeader';

type Props = {
  title: string;
  subtitle?: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  heading: string;
  message: string;
};

/*
 * One placeholder for every screen that is not built yet
 * (same look as the Reports placeholder).
 */
export default function ComingSoonScreen({
  title,
  subtitle,
  icon,
  heading,
  message,
}: Props) {
  return (
    <View style={styles.container}>
      <AppHeader title={title} subtitle={subtitle} />
      <View style={styles.body}>
        <View style={styles.iconCircle}>
          <MaterialIcons name={icon} size={30} color="#596AF0" />
        </View>
        <Text style={styles.title}>{heading}</Text>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  iconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#F0F3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 17, fontWeight: '700', color: '#222738', marginBottom: 6 },
  text: { fontSize: 13, color: '#7B8498', textAlign: 'center', lineHeight: 19 },
});
