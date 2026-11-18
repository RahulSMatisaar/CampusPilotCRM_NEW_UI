import type { LeadStatusCount } from '../types/lead.types';

/*
 * One place that reads the status-counts response, so the Leads tabs, the Leads header,
 * the Profile tiles and the Dashboard always show the same numbers.
 *
 * The response has an "All" row (the total) plus one row per status. The statuses add up
 * to the "All" row, so adding every row together would count each lead twice.
 */

const normalize = (value: unknown): string =>
  String(value ?? '').trim().toLowerCase().replace(/\s+leads?$/, '');

/** Total number of leads: the "All" row, or the sum of the other rows if there is none. */
export const getStatusCountsTotal = (counts?: LeadStatusCount[] | null): number => {
  if (!Array.isArray(counts) || counts.length === 0) return 0;
  const allRow = counts.find(item => normalize(item?.status) === 'all');
  if (allRow) return Number(allRow.count) || 0;
  return counts.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
};

/** Count for one status ("New", "Hot Leads" ...). "All" gives the total. */
export const getStatusCountByName = (counts: LeadStatusCount[] | null | undefined, status: string): number => {
  if (!Array.isArray(counts)) return 0;
  const key = normalize(status);
  if (key === 'all') return getStatusCountsTotal(counts);
  const row = counts.find(item => normalize(item?.status) === key);
  return Number(row?.count) || 0;
};
