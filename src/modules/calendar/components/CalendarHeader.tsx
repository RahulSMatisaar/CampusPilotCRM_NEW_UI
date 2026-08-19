import React, { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { CalendarHeaderProps } from '../types/calendar.types';
import { formatMonthYear } from '../utils/formatDate';

const CalendarHeader = ({
  currentMonth,
  onPreviousMonth,
  onNextMonth,
  onToday,
}: CalendarHeaderProps) => {
  return (
    <View style={styles.container}>
      <Pressable
        style={styles.iconButton}
        onPress={onPreviousMonth}
      >
        <MaterialIcons
          name="chevron-left"
          size={24}
          color="#374151"
        />
      </Pressable>

      <Text style={styles.title}>
        {formatMonthYear(currentMonth)}
      </Text>

      <View style={styles.actions}>
        {onToday && (
          <Pressable
            style={styles.todayButton}
            onPress={onToday}
          >
            <Text style={styles.todayText}>
              Today
            </Text>
          </Pressable>
        )}

        <Pressable
          style={styles.iconButton}
          onPress={onNextMonth}
        >
          <MaterialIcons
            name="chevron-right"
            size={24}
            color="#374151"
          />
        </Pressable>
      </View>
    </View>
  );
};

export default memo(CalendarHeader);

const styles = StyleSheet.create({
  container: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },

  todayButton: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },

  todayText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});