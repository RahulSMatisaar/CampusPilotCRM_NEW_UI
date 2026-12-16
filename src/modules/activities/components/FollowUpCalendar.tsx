import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const buildDays = (month: Date) => {
  const first = startOfMonth(month);
  const firstDay = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const previousTotal = new Date(month.getFullYear(), month.getMonth(), 0).getDate();

  return Array.from({ length: 42 }, (_, index) => {
    const dayOffset = index - firstDay;
    const day = dayOffset + 1;

    if (dayOffset < 0) {
      const date = new Date(month.getFullYear(), month.getMonth() - 1, previousTotal + dayOffset + 1);
      return { date, day: date.getDate(), current: false };
    }

    if (day > total) {
      const date = new Date(month.getFullYear(), month.getMonth() + 1, day - total);
      return { date, day: date.getDate(), current: false };
    }

    const date = new Date(month.getFullYear(), month.getMonth(), day);
    return { date, day, current: true };
  });
};

const sameDate = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export default function FollowUpCalendar() {
  const initial = new Date();
  const [month, setMonth] = useState(startOfMonth(initial));
  const [selectedDate, setSelectedDate] = useState(initial);

  const days = useMemo(() => buildDays(month), [month]);

  const changeMonth = (amount: number) => {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const monthLabel = month.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const isIos = Platform.OS === 'ios';
  const iosMaxFont = isIos ? 1.2 : undefined;

  return (
    <View style={[styles.card, isIos && styles.iosCard]}>
      <View style={styles.monthRow}>
        <Pressable
          hitSlop={8}
          accessibilityRole={isIos ? 'button' : undefined}
          accessibilityLabel={isIos ? 'Previous month' : undefined}
          onPress={() => changeMonth(-1)}
          style={styles.navButton}
        >
          <MaterialIcons name="chevron-left" size={24} color="#374151" />
        </Pressable>

        <Text
          style={styles.monthTitle}
          numberOfLines={1}
          maxFontSizeMultiplier={iosMaxFont}
        >
          {monthLabel}
        </Text>

        <Pressable
          hitSlop={8}
          accessibilityRole={isIos ? 'button' : undefined}
          accessibilityLabel={isIos ? 'Next month' : undefined}
          onPress={() => changeMonth(1)}
          style={styles.navButton}
        >
          <MaterialIcons name="chevron-right" size={24} color="#374151" />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEK_DAYS.map(day => (
          <Text
            key={day}
            style={styles.weekDay}
            numberOfLines={1}
            maxFontSizeMultiplier={iosMaxFont}
          >
            {day}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map(({ date, day, current }) => {
          const selected = sameDate(date, selectedDate);
          return (
            <Pressable
              key={date.toISOString()}
              onPress={() => setSelectedDate(date)}
              hitSlop={isIos ? { top: 3, bottom: 3, left: 0, right: 0 } : undefined}
              accessibilityRole={isIos ? 'button' : undefined}
              accessibilityState={isIos ? { selected } : undefined}
              style={[styles.dayCell, isIos && styles.iosDayCell]}
            >
              <View style={[styles.dayCircle, selected && styles.selectedCircle]}>
                <Text
                  style={[
                    styles.dayText,
                    isIos && styles.iosDayText,
                    !current && styles.otherMonth,
                    selected && styles.selectedText,
                  ]}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  iosCard: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  monthRow: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#20232B',
  },
  weekRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  weekDay: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 10,
    color: '#8A8F9A',
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 5,
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosDayCell: {
    height: 38,
  },
  dayCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCircle: {
    backgroundColor: '#596AF0',
  },
  dayText: {
    fontSize: 11,
    color: '#3E4350',
  },
  iosDayText: {
    fontVariant: ['tabular-nums'],
  },
  selectedText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  otherMonth: {
    color: '#C7CAD2',
  },
});
