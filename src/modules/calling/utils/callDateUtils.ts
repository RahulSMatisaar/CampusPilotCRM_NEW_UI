/**
 * Utilities for formatting and handling local dates and times for calling.
 *
 * Ensures that when the server is hosted in a different country/timezone,
 * the CRM database table receives the user's exact local date and time
 * (without shifting to UTC).
 */

export function getLocalDateTimeString(
  input?: string | number | Date | null,
): string {
  const d = input ? new Date(input) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;

  const pad = (num: number, len = 2) => String(num).padStart(len, '0');
  const year = validDate.getFullYear();
  const month = pad(validDate.getMonth() + 1);
  const day = pad(validDate.getDate());
  const hours = pad(validDate.getHours());
  const minutes = pad(validDate.getMinutes());
  const seconds = pad(validDate.getSeconds());
  const ms = pad(validDate.getMilliseconds(), 3);

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${ms}`;
}

export function getLocalDisplayDateTime(
  input?: string | number | Date | null,
): string {
  const d = input ? new Date(input) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;

  const pad = (num: number, len = 2) => String(num).padStart(len, '0');
  const year = validDate.getFullYear();
  const month = pad(validDate.getMonth() + 1);
  const day = pad(validDate.getDate());
  const hours = pad(validDate.getHours());
  const minutes = pad(validDate.getMinutes());
  const seconds = pad(validDate.getSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}
