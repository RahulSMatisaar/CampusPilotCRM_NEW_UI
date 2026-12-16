import React, { useMemo, useState } from 'react';
import {
  Platform,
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

  const isIos = Platform.OS === 'ios';
  const showDrawerButton = Boolean(navigation?.openDrawer);
  const showIosBackButton =
    isIos && !showDrawerButton && Boolean(navigation?.canGoBack?.());
  const iosIconHitSlop = isIos
    ? { top: 5, bottom: 5, left: 5, right: 5 }
    : undefined;
  const iosMaxFont = isIos ? 1.25 : undefined;

  return (
    <SafeAreaView
      style={styles.container}
      edges={isIos ? ['bottom'] : ['top', 'bottom']}
    >
      <View style={styles.header}>
        <View style={styles.leftSection}>
          {showDrawerButton ? (
            <TouchableOpacity
              style={styles.menuButton}
              activeOpacity={0.8}
              hitSlop={iosIconHitSlop}
              accessibilityRole={isIos ? 'button' : undefined}
              accessibilityLabel={isIos ? 'Open navigation menu' : undefined}
              onPress={() => navigation.openDrawer()}
            >
              <MaterialIcons
                name="menu"
                size={21}
                color="#252A3A"
              />
            </TouchableOpacity>
          ) : showIosBackButton ? (
            <TouchableOpacity
              style={styles.menuButton}
              activeOpacity={0.8}
              hitSlop={iosIconHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => navigation.goBack()}
            >
              <MaterialIcons
                name="arrow-back"
                size={21}
                color="#252A3A"
              />
            </TouchableOpacity>
          ) : null}

          <View
            style={[
              styles.titleContainer,
              isIos && !showDrawerButton && !showIosBackButton && styles.iosTitleNoButton,
            ]}
          >
            <Text
              style={styles.title}
              numberOfLines={1}
              maxFontSizeMultiplier={iosMaxFont}
            >
              Calendar
            </Text>
            <Text
              style={styles.subtitle}
              numberOfLines={1}
              maxFontSizeMultiplier={iosMaxFont}
            >
              Schedules & agenda
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
        keyboardDismissMode={isIos ? 'on-drag' : undefined}
        keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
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
          scrollEnabled={isIos ? false : undefined}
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
  iosTitleNoButton: {
    marginLeft: 0,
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
