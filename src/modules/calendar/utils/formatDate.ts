/**
 * 30 Jul 2026
 */
export const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Jul 2026
 */
export const formatMonthYear = (date: Date): string => {
  return date.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
};

/**
 * 30
 */
export const formatDay = (date: Date): string => {
  return date.getDate().toString();
};

/**
 * Mon
 */
export const formatWeekDay = (date: Date): string => {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
  });
};

/**
 * Thursday
 */
export const formatFullWeekDay = (date: Date): string => {
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
  });
};

/**
 * 09:30 AM
 */
export const formatTime = (date: Date): string => {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * 30 Jul 2026, 09:30 AM
 */
export const formatDateTime = (date: Date): string => {
  return `${formatDate(date)}, ${formatTime(date)}`;
};

/**
 * 2026-07-30
 * Useful for API requests.
 */
export const formatApiDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

/**
 * Checks whether two dates are the same calendar day.
 */
export const isSameDate = (
  firstDate: Date,
  secondDate: Date,
): boolean => {
  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
};