import React, { memo, useMemo } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import CalendarDay from './CalendarDay';
import { CalendarGridProps } from '../types/calendar.types';
import { generateCalendarDays } from '../utils/calendar';
const WEEK_DAYS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];
const CalendarGrid = ({
  currentMonth,
  selectedDate,
  selectedRange,
  events = [],
  onSelectDate,
}: CalendarGridProps) => {
  const days = useMemo(
    () =>
      generateCalendarDays(
        currentMonth,
        selectedDate,
        selectedRange,
        events,
      ),
    [
      currentMonth,
      selectedDate,
      selectedRange,
      events,
    ],
  );
  return (
    <View style={styles.container}>
      {/* Week Header */}
      <View style={styles.weekHeader}>
        {WEEK_DAYS.map(day => (
          <View
            key={day}
            style={styles.weekCell}
          >
            <Text
              style={styles.weekDay}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {day}
            </Text>
          </View>
        ))}
      </View>
      {/* Calendar Grid */}
      <View style={styles.grid}>
        {days.map(day => (
          <View
            key={day.date.toISOString()}
            style={styles.dayWrapper}
          >
            <CalendarDay
              day={day}
              onPress={onSelectDate}
            />
          </View>
        ))}
      </View>
    </View>
  );
};
export default memo(CalendarGrid);
const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  weekHeader: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
  },
  weekDay: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayWrapper: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    marginVertical: 2,
  },
});