import { Activity } from '../types/activity.types';

export const activitiesMockData: Activity[] = [
  {
    id: '1',
    leadName: 'Rahul Suryawanshi',
    activityType: 'Call',
    status: 'Pending',
    dueDate: '15 Jun 2026',
    counselor: 'Priya',
  },
  {
    id: '2',
    leadName: 'Amit Patil',
    activityType: 'Follow Up',
    status: 'Completed',
    dueDate: '16 Jun 2026',
    counselor: 'Sneha',
  },
];