import { QuickDateRange } from '../types/calendar.types';

export const QUICK_DATE_RANGES: QuickDateRange[] = [
  {
    id: 'today',
    label: 'Today',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'yesterday',
    label: 'Yesterday',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'thisWeek',
    label: 'This Week',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'lastWeek',
    label: 'Last Week',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'thisMonth',
    label: 'This Month',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'lastMonth',
    label: 'Last Month',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'last30Days',
    label: 'Last 30 Days',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'last90Days',
    label: 'Last 90 Days',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'allDates',
    label: 'All Dates',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },

  {
    id: 'custom',
    label: 'Custom Range',
    getRange: () => ({
      startDate: new Date(),
      endDate: new Date(),
    }),
  },
];