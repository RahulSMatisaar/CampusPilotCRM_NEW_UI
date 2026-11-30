export const formatTimelineTime = (
  date: string,
) => {
  if (!date || Number.isNaN(new Date(date).getTime())) return 'Date not recorded';
  return new Date(date).toLocaleTimeString(
    'en-US',
    {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC',
    },
  );
};
