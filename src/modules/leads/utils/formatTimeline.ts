const IST_OFFSET_MS = 330 * 60_000;

/**
 * Shift a valid timestamp by +05:30 so UTC formatting and date keys always
 * resolve in IST without relying on device timezone or runtime tzdata.
 */
const toIstShiftedDate = (date?: string | null): Date | null => {
  if (!date) return null;
  const ms = new Date(date).getTime();
  if (Number.isNaN(ms)) return null;
  return new Date(ms + IST_OFFSET_MS);
};

export const getTimelineDateKey = (
  date?: string | null,
): string => {
  const istDate = toIstShiftedDate(date);
  if (!istDate) return 'invalid';
  return istDate.toISOString().slice(0, 10);
};

export const formatTimelineDate = (
  date?: string | null,
): string => {
  const istDate = toIstShiftedDate(date);
  if (!istDate) return 'Date not recorded';
  return istDate.toLocaleDateString(
    'en-US',
    {
      month: 'long',
      day: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    },
  );
};

export const formatTimelineTime = (
  date?: string | null,
): string => {
  const istDate = toIstShiftedDate(date);
  if (!istDate) return 'Date not recorded';
  return istDate.toLocaleTimeString(
    'en-US',
    {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC',
    },
  );
};
