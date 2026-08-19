import { DateRange } from '../types/calendar.types';

/**
 * Removes the time portion from a date.
 */
const startOfDay = (date: Date): Date => {
  const newDate = new Date(date);

  newDate.setHours(0, 0, 0, 0);

  return newDate;
};

/**
 * Sets time to 23:59:59.999
 */
const endOfDay = (date: Date): Date => {
  const newDate = new Date(date);

  newDate.setHours(23, 59, 59, 999);

  return newDate;
};

/**
 * Today
 */
export const getTodayRange = (): DateRange => {
  const today = new Date();

  return {
    startDate: startOfDay(today),
    endDate: endOfDay(today),
  };
};

/**
 * Yesterday
 */
export const getYesterdayRange = (): DateRange => {
  const yesterday = new Date();

  yesterday.setDate(yesterday.getDate() - 1);

  return {
    startDate: startOfDay(yesterday),
    endDate: endOfDay(yesterday),
  };
};

/**
 * Monday → Today
 */
export const getThisWeekRange = (): DateRange => {
  const today = new Date();

  const start = new Date(today);

  const day = start.getDay();

  const diff = day === 0 ? -6 : 1 - day;

  start.setDate(start.getDate() + diff);

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(today),
  };
};

/**
 * Previous Monday → Previous Sunday
 */
export const getLastWeekRange = (): DateRange => {
  const today = new Date();

  const currentMonday = new Date(today);

  const day = currentMonday.getDay();

  const diff = day === 0 ? -6 : 1 - day;

  currentMonday.setDate(currentMonday.getDate() + diff);

  const start = new Date(currentMonday);

  start.setDate(start.getDate() - 7);

  const end = new Date(start);

  end.setDate(end.getDate() + 6);

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(end),
  };
};

/**
 * First day of current month → Today
 */
export const getThisMonthRange = (): DateRange => {
  const today = new Date();

  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    1,
  );

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(today),
  };
};

/**
 * First day → Last day of previous month
 */
export const getLastMonthRange = (): DateRange => {
  const today = new Date();

  const start = new Date(
    today.getFullYear(),
    today.getMonth() - 1,
    1,
  );

  const end = new Date(
    today.getFullYear(),
    today.getMonth(),
    0,
  );

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(end),
  };
};

/**
 * Last 30 days including today
 */
export const getLast30DaysRange = (): DateRange => {
  const end = new Date();

  const start = new Date();

  start.setDate(end.getDate() - 29);

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(end),
  };
};

/**
 * Last 90 days including today
 */
export const getLast90DaysRange = (): DateRange => {
  const end = new Date();

  const start = new Date();

  start.setDate(end.getDate() - 89);

  return {
    startDate: startOfDay(start),
    endDate: endOfDay(end),
  };
};

/**
 * Very wide range.
 * Can be adjusted later based on backend limits.
 */
export const getAllDatesRange = (): DateRange => ({
  startDate: new Date(2000, 0, 1),
  endDate: endOfDay(new Date()),
});