import React, { memo } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CalendarDayProps } from '../types/calendar.types';
const CELL_SIZE = 44;
const CalendarDay = ({
  day,
  onPress,
}: CalendarDayProps) => {
  const {
    isCurrentMonth,
    isToday,
    isDisabled,
    isRangeStart,
    isRangeEnd,
    isInRange,
    hasEvents,
  } = day;
  const isSelected =
    isRangeStart || isRangeEnd;
  const isIos = Platform.OS === 'ios';
  return (
    <Pressable
      disabled={isDisabled}
      onPress={() => onPress(day.date)}
      accessibilityRole={isIos ? 'button' : undefined}
      accessibilityState={
        isIos ? { selected: isSelected, disabled: isDisabled } : undefined
      }
      style={({ pressed }) => [
        styles.container,
        pressed &&
          !isDisabled &&
          styles.pressed,
      ]}
    >
      {/* Range Background */}
      {(isInRange ||
        isRangeStart ||
        isRangeEnd) && (
        <View
          style={[
            styles.rangeBackground,

            isRangeStart &&
              styles.rangeStart,
            isRangeEnd &&
              styles.rangeEnd,
          ]}
        />
      )}
      {/* Selected Circle */}
      {isSelected && (
        <View style={styles.selectionCircle} />
      )}
      {/* Today Border */}
      {isToday && !isSelected && (
        <View style={styles.todayCircle} />
      )}
      <Text
        style={[
          styles.dayText,
          isIos && styles.iosDayText,
          !isCurrentMonth &&
            styles.otherMonth,
          isSelected &&
            styles.selectedText,
          isDisabled &&
            styles.disabled,
          isToday &&
            !isSelected &&
            styles.todayText,
        ]}
        maxFontSizeMultiplier={isIos ? 1.2 : undefined}
      >
        {day.day}
      </Text>
      {hasEvents && (
        <View
          style={[
            styles.eventDot,
            isSelected &&
              styles.selectedEventDot,
          ]}
        />
      )}
    </Pressable>
  );
};
export default memo(CalendarDay);
const styles = StyleSheet.create({
  container: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 4,
    overflow: 'visible',
  },
  pressed: {
    opacity: 0.7,
  },
  rangeBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: '#DBEAFE',
 },
  rangeStart: {
    left: CELL_SIZE / 2,
  },
  rangeEnd: {
    right: CELL_SIZE / 2,
  },
  selectionCircle: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2563EB',
  },
  todayCircle: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#2563EB',
  },
  dayText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  iosDayText: {
    fontVariant: ['tabular-nums'],
  },
  selectedText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  todayText: {
    color: '#2563EB',
    fontWeight: '700',
  },
  otherMonth: {
    color: '#BDBDBD',
  },
  disabled: {
    color: '#D1D5DB',
  },
  eventDot: {
    position: 'absolute',
    bottom: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  selectedEventDot: {
    backgroundColor: '#FFFFFF',
  },
});