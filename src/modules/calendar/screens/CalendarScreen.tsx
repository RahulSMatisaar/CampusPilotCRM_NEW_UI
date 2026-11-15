import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import AgendaList from '../components/AgendaList';
import CalendarGrid from '../components/CalendarGrid';
import CalendarHeader from '../components/CalendarHeader';
import CalendarLegend from '../components/CalendarLegend';
import QuickDateRanges from '../components/QuickDateRanges';

import { useDateRange } from '../hooks/useDateRange';
import {
  CalendarEvent,
  DateRange,
} from '../types/calendar.types';

const CalendarScreen = ({ navigation }: any) => {
  const [selectedDate, setSelectedDate] =
    useState<Date | null>(null);

  const [selectedRange, setSelectedRange] =
    useState<DateRange>({});

  const {
    currentMonth,
    applyQuickRange,
    goToNextMonth,
    goToPreviousMonth,
    goToToday,
    selectDate,
  } = useDateRange({
    selectedDate,
    selectedRange,
    onSelectedDateChange:
      setSelectedDate,
    onSelectedRangeChange:
      setSelectedRange,
  });
  /**
   * Replace this with calendarApi.ts later
   */
  const events: CalendarEvent[] = [];

  const filteredEvents = useMemo(() => {
    const { startDate, endDate } = selectedRange;

    if (!startDate || !endDate) {
      return events;
    }

    const startTime = startDate.getTime();
    const endTime = endDate.getTime();

    return events.filter(event => {
      const eventTime = event.startDate.getTime();

      return (
        eventTime >= startTime &&
        eventTime <= endTime
      );
    });
  }, [events, selectedRange]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.leftSection}>
          {navigation?.openDrawer && (
            <TouchableOpacity
              style={styles.menuButton}
              activeOpacity={0.8}
              onPress={() => navigation.openDrawer()}
            >
              <MaterialIcons
                name="menu"
                size={21}
                color="#252A3A"
              />
            </TouchableOpacity>
          )}

          <View style={styles.titleContainer}>
            <Text style={styles.title}>Calendar</Text>
            <Text style={styles.subtitle}>Schedules & agenda</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <CalendarHeader
          currentMonth={currentMonth}
          onPreviousMonth={goToPreviousMonth}
          onNextMonth={goToNextMonth}
          onToday={goToToday}
        />

        <QuickDateRanges
          onSelectRange={(_, range) => {
            applyQuickRange(range);
          }}
        />

        <CalendarGrid
          currentMonth={currentMonth}
          selectedDate={selectedDate}
          selectedRange={selectedRange}
          events={events}
          onSelectDate={selectDate}
        />

        <CalendarLegend />

        <AgendaList
          events={filteredEvents}
          onEventPress={event => {
            console.log(
              'Selected Event:',
              event.id,
            );
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

export default CalendarScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#F4F5FA',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: '#ECEEF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    marginLeft: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222738',
  },
  subtitle: {
    fontSize: 10,
    color: '#7B8190',
    marginTop: 2,
  },
  content: {
    paddingBottom: 24,
  },
});
