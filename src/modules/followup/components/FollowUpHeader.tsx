import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

type Props = { navigation: any; viewMode: 'calendar' | 'list'; onChangeView: (mode: 'calendar' | 'list') => void };
const BLUE = '#344DB5';

export default function FollowUpHeader({ navigation, viewMode, onChangeView }: Props) {
  return (
    <View style={styles.header}>
      <View style={styles.leftSection}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
          onPress={() => navigation.openDrawer()}
          style={styles.menuButton}
          activeOpacity={0.8}
        >
          <MaterialIcons name="menu" size={23} color="#374151" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Follow-ups</Text>
          <Text style={styles.subtitle}>Your schedule</Text>
        </View>
      </View>
      <View style={styles.toggle}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Calendar view" onPress={() => onChangeView('calendar')} style={[styles.toggleButton, viewMode === 'calendar' && styles.toggleActive]}>
          <MaterialIcons name="calendar-month" size={15} color={viewMode === 'calendar' ? BLUE : '#7B8498'} />
          <Text style={[styles.toggleText, viewMode === 'calendar' && styles.toggleTextActive]}>Calendar</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="List view" onPress={() => onChangeView('list')} style={[styles.toggleButton, viewMode === 'list' && styles.toggleActive]}>
          <MaterialIcons name="view-list" size={15} color={viewMode === 'list' ? BLUE : '#7B8498'} />
          <Text style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}>List</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#EEF0F3' },
  leftSection: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  menuButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F6FA' },
  titleContainer: { marginLeft: 9 },
  title: { fontSize: 21, fontWeight: '800', color: '#172033' },
  subtitle: { fontSize: 11, color: '#7B8498', marginTop: 2 },
  toggle: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10, marginLeft: 8 },
  toggleButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 7 },
  toggleActive: { backgroundColor: '#fff', elevation: 1 },
  toggleText: { color: '#7B8498', fontSize: 11, fontWeight: '600' },
  toggleTextActive: { color: BLUE },
});
