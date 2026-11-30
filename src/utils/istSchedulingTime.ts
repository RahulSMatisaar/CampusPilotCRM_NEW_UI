export type IstDateTimeSelection = {
  dateKey: string;
  time: string;
};

const IST_OFFSET_MINUTES = 330;
const pad2 = (value: number) => String(value).padStart(2, '0');

/** Returns today's calendar date and current wall-clock time in Asia/Kolkata. */
export const getCurrentIstSelection = (): IstDateTimeSelection => {
  const shifted = new Date(Date.now() + IST_OFFSET_MINUTES * 60_000);
  return {
    dateKey: shifted.toISOString().slice(0, 10),
    time: `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`,
  };
};

/** Format a YYYY-MM-DD calendar key without relying on the device timezone. */
export const formatIstDateKey = (
  dateKey: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  },
): string => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' }).format(date);
};

/** Format a 24-hour HH:mm wall-clock value as a 12-hour time label. */
export const formatIstTime = (time: string): string => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour24 > 23 || minute > 59) return time;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${pad2(minute)} ${period}`;
};

/**
 * Convert an explicitly selected Asia/Kolkata wall-clock time to the UTC ISO
 * representation used by the scheduling endpoints (their examples end in Z).
 */
export const istSelectionToUtcIso = (dateKey: string, time: string): string => {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dateMatch || !timeMatch) throw new Error('Please choose a valid date and time.');

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    throw new Error('Please choose a valid date and time.');
  }

  const utc = new Date(`${dateKey}T${time}:00.000+05:30`);
  if (Number.isNaN(utc.getTime())) throw new Error('Please choose a valid date and time.');
  return utc.toISOString();
};

export const isUtcScheduleInFuture = (utcIso: string, now = Date.now()): boolean => {
  const instant = Date.parse(utcIso);
  return Number.isFinite(instant) && instant > now;
};
