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
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import CalendarBottomSheet from './CalendarBottomSheet';

import {
  DateRange,
  DateRangePickerProps,
} from '../types/calendar.types';

import { useDateRange } from '../hooks/useDateRange';
import { formatDate } from '../utils/formatDate';

const DateRangePicker = ({
  value,
  placeholder = 'Select Date Range',
  events = [],
  disabled = false,
  onChange,
  compact = false,
}: DateRangePickerProps & {
  compact?: boolean;
}) => {
  const [visible, setVisible] =
    useState(false);

  const [selectedRangeId, setSelectedRangeId] =
    useState('today');

  const [draftRange, setDraftRange] =
    useState<DateRange>(
      value ?? {},
    );

  const [draftDate, setDraftDate] =
    useState<Date | null>(
      value?.startDate ?? null,
    );

  const {
    currentMonth,
    selectedDate,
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
    setDraftRange(value ?? {});
    setDraftDate(
      value?.startDate ?? null,
    );
  }, [value]);

  const handleApply = () => {
    if (draftRange) {
      onChange(draftRange);
    }

    setVisible(false);
  };

  const displayValue =
    value?.startDate &&
    value?.endDate
      ? `${formatDate(
          value.startDate,
        )} - ${formatDate(
          value.endDate,
        )}`
      : placeholder;

  const isIos = Platform.OS === 'ios';

  return (
    <>
      <Pressable
        disabled={disabled}
        hitSlop={
          isIos && compact
            ? { top: 4, bottom: 4, left: 0, right: 0 }
            : undefined
        }
        accessibilityRole={isIos ? 'button' : undefined}
        style={[
          styles.input,
          compact &&
            styles.compactInput,
          disabled &&
            styles.disabledInput,
        ]}
        onPress={() => {
          setDraftRange(
            value ?? {},
          );

          setDraftDate(
            value?.startDate ?? null,
          );

          setVisible(true);
        }}
      >
        <Text
          style={[
            styles.text,
            isIos && styles.iosText,
            compact &&
              styles.compactText,
            disabled &&
              styles.disabledText,
          ]}
          numberOfLines={1}
          maxFontSizeMultiplier={isIos ? 1.25 : undefined}
        >
          {displayValue}
        </Text>

        <MaterialIcons
          name="date-range"
          size={
            compact
              ? 16
              : 22
          }
          color="#6B7280"
        />
      </Pressable>

      <CalendarBottomSheet
        visible={visible}
        currentMonth={currentMonth}
        selectedDate={selectedDate}
        selectedRange={draftRange}
        selectedRangeId={
          selectedRangeId
        }
        events={events}
        onClose={() => {
          setDraftRange(
            value ?? {},
          );

          setDraftDate(
            value?.startDate ?? null,
          );

          setVisible(false);
        }}
        onApply={handleApply}
        onSelectDate={selectDate}
        onSelectRange={(
          id,
          range,
        ) => {
          setSelectedRangeId(id);
          applyQuickRange(range);
        }}
        onPreviousMonth={
          goToPreviousMonth
        }
        onNextMonth={
          goToNextMonth
        }
        onToday={goToToday}
      />
    </>
  );
};

export default memo(
  DateRangePicker,
);

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent:
      'space-between',
    alignItems: 'center',
  },

  /*
   * Compact version is used
   * only by the Timeline.
   *
   * The normal DateRangePicker
   * remains unchanged.
   */
  compactInput: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 9,
  },

  disabledInput: {
    backgroundColor: '#F9FAFB',
  },

  text: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    fontWeight: '500',
    marginRight: 8,
  },
  iosText: {
    fontVariant: ['tabular-nums'],
  },

  compactText: {
    fontSize: 10,
    fontWeight: '500',
    marginRight: 6,
  },

  disabledText: {
    color: '#9CA3AF',
  },
});