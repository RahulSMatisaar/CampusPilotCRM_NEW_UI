import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import AppHeader from '../../../components/AppHeader';
import { useRole } from '../../../roles/useRole';

type Props = { navigation?: any; viewMode: 'calendar' | 'list'; onChangeView: (mode: 'calendar' | 'list') => void };
const BLUE = '#344DB5';

export default function FollowUpHeader({ viewMode, onChangeView }: Props) {
  const role = useRole();
  const toggleHitSlop = Platform.OS === 'ios' ? { top: 6, bottom: 6, left: 4, right: 4 } : undefined;
  return (
    <AppHeader title="Follow-ups" subtitle={role === 'counselor' ? 'Your schedule' : 'Team schedule'}>
      <View style={styles.toggleRow}>
        <View style={styles.toggle}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Calendar view"
            accessibilityState={{ selected: viewMode === 'calendar' }}
            hitSlop={toggleHitSlop}
            onPress={() => onChangeView('calendar')}
            style={[styles.toggleButton, viewMode === 'calendar' && styles.toggleActive]}
          >
            <MaterialIcons name="calendar-month" size={15} color={viewMode === 'calendar' ? BLUE : '#7B8498'} />
            <Text
              style={[styles.toggleText, viewMode === 'calendar' && styles.toggleTextActive]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              Calendar
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="List view"
            accessibilityState={{ selected: viewMode === 'list' }}
            hitSlop={toggleHitSlop}
            onPress={() => onChangeView('list')}
            style={[styles.toggleButton, viewMode === 'list' && styles.toggleActive]}
          >
            <MaterialIcons name="view-list" size={15} color={viewMode === 'list' ? BLUE : '#7B8498'} />
            <Text
              style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              List
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </AppHeader>
  );
}

const styles = StyleSheet.create({
  toggleRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingBottom: 10 },
  toggle: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10 },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 7,
    ...(Platform.OS === 'ios' ? { minHeight: 36, justifyContent: 'center' } : null),
  },
  toggleActive: {
    backgroundColor: '#fff',
    elevation: 1,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.08,
          shadowRadius: 2,
        }
      : null),
  },
  toggleText: { color: '#7B8498', fontSize: 11, fontWeight: '600' },
  toggleTextActive: { color: BLUE },
});
