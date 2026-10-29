import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';



export default function DashboardHeader({ navigation }: { navigation: any }) {
  const user = useSelector((state: RootState) => state.auth.user);
  const fullName = user?.fullName?.trim() || user?.username?.trim() || 'Counsellor';
  const firstName = fullName.split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <TouchableOpacity
          style={styles.menuButton}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
          onPress={() => navigation.openDrawer()}
        >
          <MaterialIcons name="menu" size={23} color="#374151" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.greeting}>Hi, {firstName}</Text>
          <Text style={styles.subtitle}>{date}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#EEF0F3' },
  leftSection: { flexDirection: 'row', alignItems: 'center' },
  menuButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F6FA' },
  titleContainer: { marginLeft: 9 },
  greeting: { fontSize: 18, fontWeight: '800', color: '#182238' },
  subtitle: { marginTop: 3, fontSize: 10, color: '#7B8498' },
});
