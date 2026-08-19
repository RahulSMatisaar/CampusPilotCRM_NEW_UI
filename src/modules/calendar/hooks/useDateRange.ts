import { useCallback, useEffect, useState } from 'react';
import {
  CalendarSelectionMode,
  DateRange,
} from '../types/calendar.types';
import { getTodayRange } from '../utils/dateRanges';
interface UseDateRangeProps {
  selectedDate: Date | null;

  selectedRange: DateRange;

  onSelectedDateChange: (
    date: Date | null,
  ) => void;

  onSelectedRangeChange: (
    range: DateRange,
  ) => void;
}
interface UseDateRangeReturn {
  currentMonth: Date;
  selectedDate: Date | null;
  selectedRange: DateRange;
  selectionMode: CalendarSelectionMode;
  setSelectedDate: (date: Date | null) => void;
  setSelectedRange: (range: DateRange) => void;
  goToPreviousMonth: () => void;
  goToNextMonth: () => void;
  goToToday: () => void;
  selectDate: (date: Date) => void;
  applyQuickRange: (range: DateRange) => void;
  reset: () => void;
}
export const useDateRange = ({
  selectedDate,
  selectedRange,
  onSelectedDateChange,
  onSelectedRangeChange,
}: UseDateRangeProps): UseDateRangeReturn => {
    const today = getTodayRange();
    const [currentMonth, setCurrentMonth] =
      useState(
        new Date(
          today.startDate!.getFullYear(),
          today.startDate!.getMonth(),
          1,
        ),
      );
    
    const [
      selectionMode,
      setSelectionMode,
    ] = useState<CalendarSelectionMode>(
      'start',
    );
    useEffect(() => {
  if (!selectedRange.startDate) {
    return;
  }

  setCurrentMonth(
    new Date(
      selectedRange.startDate.getFullYear(),
      selectedRange.startDate.getMonth(),
      1,
    ),
  );
}, [selectedRange.startDate]);
    const goToPreviousMonth =
      useCallback(() => {
        setCurrentMonth(previous => {
          return new Date(
            previous.getFullYear(),
            previous.getMonth() - 1,
            1,
          );
        });
      }, []);
    const goToNextMonth =
      useCallback(() => {
        setCurrentMonth(previous => {
          return new Date(
            previous.getFullYear(),
            previous.getMonth() + 1,
            1,
          );
        });
      }, []);
    const goToToday = useCallback(() => {
      const today = getTodayRange();
      setCurrentMonth(
        new Date(
          today.startDate!.getFullYear(),
          today.startDate!.getMonth(),
          1,
        ),
      );
      onSelectedDateChange(today.startDate!);
      onSelectedRangeChange(today);
      setSelectionMode('start');
    }, [
  onSelectedDateChange,
  onSelectedRangeChange,
]);
   const selectDate = useCallback(
  (date: Date) => {
    onSelectedDateChange(date);

    setCurrentMonth(
      new Date(
        date.getFullYear(),
        date.getMonth(),
        1,
      ),
    );

    /**
     * First click
     */
    if (
      selectionMode === 'start' ||
      !selectedRange.startDate ||
      selectedRange.endDate
    ) {
      onSelectedRangeChange({
        startDate: date,
      });

      setSelectionMode('end');
      return;
    }

    /**
     * Second click
     */
  const startDate = selectedRange.startDate!;

let start = startDate;
let end = date;

if (end.getTime() < start.getTime()) {
  [start, end] = [end, start];
}

    onSelectedRangeChange({
      startDate: start,
      endDate: end,
    });

    setSelectionMode('start');
  },
  [
    selectionMode,
    selectedRange,
    onSelectedDateChange,
    onSelectedRangeChange,
  ],
);
    const applyQuickRange =
      useCallback((range: DateRange) => {
        onSelectedRangeChange(range);
        onSelectedDateChange(
          range.startDate ?? null,
        );
        if (range.startDate) {
          setCurrentMonth(
            new Date(
              range.startDate.getFullYear(),
              range.startDate.getMonth(),
              1,
            ),
          );
        }
        setSelectionMode('start');
     }, [
  onSelectedDateChange,
  onSelectedRangeChange,
]);
    const reset = useCallback(() => {
      onSelectedDateChange(null);
      onSelectedRangeChange({});
      setSelectionMode('start');
      const today = new Date();
      setCurrentMonth(
        new Date(
          today.getFullYear(),
          today.getMonth(),
          1,
        ),
      );
    }, [
  onSelectedDateChange,
  onSelectedRangeChange,
]);
    return {
      currentMonth,
      selectedDate,
      selectedRange,
      selectionMode,
     setSelectedDate:
  onSelectedDateChange,

setSelectedRange:
  onSelectedRangeChange,
      goToPreviousMonth,
      goToNextMonth,
      goToToday,
      selectDate,
      applyQuickRange,
      reset,
    };
  };