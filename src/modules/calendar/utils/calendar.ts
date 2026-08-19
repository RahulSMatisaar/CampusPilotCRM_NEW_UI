import {
  CalendarDay,
  CalendarEvent,
  DateRange,
} from '../types/calendar.types';
import { isSameDate } from './formatDate';
/**
 * Total days in month
 */
export const getDaysInMonth = (
  year: number,
  month: number,
): number => {
  return new Date(year, month + 1, 0).getDate();
};
/**
 * First day of month
 * Sunday = 0
 */
export const getFirstDayOfMonth = (
  year: number,
  month: number,
): number => {
  return new Date(year, month, 1).getDay();
};
/**
 * Today?
 */
export const isToday = (
  date: Date,
): boolean => {
  return isSameDate(date, new Date());
};
/**
 * Current month?
 */
export const isCurrentMonth = (
  date: Date,
  currentMonth: Date,
): boolean => {
  return (
    date.getMonth() === currentMonth.getMonth() &&
    date.getFullYear() === currentMonth.getFullYear()
  );
};
/**
 * Selected date?
 */
export const isSelectedDate = (
  date: Date,
  selectedDate?: Date | null,
): boolean => {
  if (!selectedDate) {
    return false;
  }
  return isSameDate(date, selectedDate);
};
/**
 * Range start?
 */
export const isRangeStart = (
  date: Date,
  range?: DateRange,
): boolean => {
  if (!range?.startDate) {
    return false;
  }
  return isSameDate(date, range.startDate);
};
/**
 * Range end?
 */
export const isRangeEnd = (
  date: Date,
  range?: DateRange,
): boolean => {
  if (!range?.endDate) {
    return false;
  }
  return isSameDate(date, range.endDate);
};
/**
 * Between start & end?
 */
export const isDateInRange = (
  date: Date,
  range?: DateRange,
): boolean => {
  if (
    !range?.startDate ||
    !range?.endDate
  ) {
    return false;
  }
  return (
    date > range.startDate &&
    date < range.endDate
  );
};
/**
 * Has events?
 */
export const hasEvents = (
  date: Date,
  events: CalendarEvent[] = [],
): boolean => {
  return events.some(event =>
    isSameDate(event.startDate, date),
  );
};
/**
 * Generate 42 calendar cells
 */
export const generateCalendarDays = (
  currentMonth: Date,
  selectedDate?: Date | null,
  selectedRange?: DateRange,
  events: CalendarEvent[] = [],
): CalendarDay[] => {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = getDaysInMonth(
    year,
    month,
  );
  const firstDay = getFirstDayOfMonth(
    year,
    month,
  );
  const offset =
    firstDay === 0
      ? 6
      : firstDay - 1;
  const days: CalendarDay[] = [];
  const createDay = (
    date: Date,
    current: boolean,
  ): CalendarDay => ({
    date,
    day: date.getDate(),
    month: date.getMonth(),
    year: date.getFullYear(),
    isToday: isToday(date),
    isCurrentMonth: current,
    isDisabled: false,
    hasEvents: hasEvents(
      date,
      events,
    ),
    isSelected: isSelectedDate(
      date,
      selectedDate,
    ),
    isRangeStart: isRangeStart(
      date,
      selectedRange,
    ),
    isRangeEnd: isRangeEnd(
      date,
      selectedRange,
    ),
    isInRange: isDateInRange(
      date,
      selectedRange,
    ),
  });
  /**
   * Previous month
   */
  for (let i = offset; i > 0; i--) {
    const date = new Date(
      year,
      month,
      1 - i,
    );
    days.push(createDay(date, false));
  }
  /**
   * Current month
   */
  for (
    let day = 1;
    day <= daysInMonth;
    day++
  ) {
    const date = new Date(
      year,
      month,
      day,
    );
    days.push(createDay(date, true));
  }
  /**
   * Next month
   */
  while (days.length < 42) {
    const nextDay =
      days.length -
      (offset + daysInMonth) +
      1;
    const date = new Date(
      year,
      month + 1,
      nextDay,
    );
    days.push(createDay(date, false));
  }
  return days;
};