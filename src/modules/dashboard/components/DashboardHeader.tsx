import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';



export default function DashboardHeader() {
  const user = useSelector((state: RootState) => state.auth.user);
  const fullName = user?.fullName?.trim() || user?.username?.trim() || 'Counsellor';
  const firstName = fullName.split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>Hi, {firstName}</Text>
      <Text style={styles.subtitle}>{date}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  greeting: { fontSize: 18, fontWeight: '800', color: '#182238' },
  subtitle: { marginTop: 3, fontSize: 10, color: '#7B8498' },
});
