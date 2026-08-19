import React, { useMemo,useState, } from 'react';
import {
 
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
const CalendarScreen = () => {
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
    <SafeAreaView style={styles.container}>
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

  content: {
    paddingBottom: 24,
  },
});