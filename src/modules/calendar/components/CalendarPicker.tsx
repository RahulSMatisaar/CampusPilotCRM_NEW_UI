import React, {
  memo,
  useEffect,
  useState,
} from 'react';

import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import CalendarBottomSheet from './CalendarBottomSheet';

import {
  CalendarPickerProps,
  DateRange,
} from '../types/calendar.types';
import { useDateRange } from '../hooks/useDateRange';
import { formatDate } from '../utils/formatDate';

const CalendarPicker = ({
  value,
  placeholder = 'Select Date',
  events = [],
  onChange,
}: CalendarPickerProps) => {
  const [visible, setVisible] = useState(false);

  const [selectedRangeId, setSelectedRangeId] =
    useState('today');
  const [draftDate, setDraftDate] =
    useState<Date | null>(value ?? null);

  const [draftRange, setDraftRange] =
    useState<DateRange>(
      value
        ? {
          startDate: value,
          endDate: value,
        }
        : {},
    );

  const {
    currentMonth,
    selectedDate,
    selectedRange,
    selectDate,
    applyQuickRange,
    goToPreviousMonth,
    goToNextMonth,
    goToToday,
  } = useDateRange({
    selectedDate: draftDate,
    selectedRange: draftRange,
    onSelectedDateChange: setDraftDate,
    onSelectedRangeChange: setDraftRange,
  });
  useEffect(() => {
    setDraftDate(value ?? null);

    setDraftRange(
      value
        ? {
          startDate: value,
          endDate: value,
        }
        : {},
    );
  }, [value]);
  const handleApply = () => {
    if (draftDate) {
      onChange(draftDate);
    }
    setVisible(false);
  };

  const isIos = Platform.OS === 'ios';

  return (
    <>
      <Pressable
        style={styles.input}
        accessibilityRole={isIos ? 'button' : undefined}
        onPress={() => {
          setDraftDate(value ?? null);

          setDraftRange(
            value
              ? {
                startDate: value,
                endDate: value,
              }
              : {},
          );

          setVisible(true);
        }}
      >
        <View style={isIos ? styles.iosLabelWrapper : undefined}>
          <Text
            style={[styles.label, isIos && styles.iosLabel]}
            numberOfLines={isIos ? 1 : undefined}
            maxFontSizeMultiplier={isIos ? 1.25 : undefined}
          >
            {value
              ? formatDate(value)
              : placeholder}
          </Text>
        </View>

        <MaterialIcons
          name="calendar-month"
          size={22}
          color="#6B7280"
        />
      </Pressable>

      <CalendarBottomSheet
        visible={visible}
        currentMonth={currentMonth}
        selectedDate={selectedDate}
        selectedRange={selectedRange}
        selectedRangeId={selectedRangeId}
        events={events}
        onClose={() => {
          setDraftDate(value ?? null);

          setDraftRange(
            value
              ? {
                startDate: value,
                endDate: value,
              }
              : {},
          );

          setVisible(false);
        }}
        onApply={handleApply}
        onSelectDate={selectDate}
        onSelectRange={(id, range) => {
          setSelectedRangeId(id);
          applyQuickRange(range);
        }}
        onPreviousMonth={goToPreviousMonth}
        onNextMonth={goToNextMonth}
        onToday={goToToday}
      />
    </>
  );
};

export default memo(CalendarPicker);

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },

  iosLabelWrapper: {
    flex: 1,
    marginRight: 8,
  },
  label: {
    fontSize: 15,
    color: '#111827',
    fontWeight: '500',
  },
  iosLabel: {
    fontVariant: ['tabular-nums'],
  },
});