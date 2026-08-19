export interface TimelineItem {
  id: string;

  activityType: string;

  title: string;

  description: string;

  activityDate: string;

  referenceId: string | null;

  userName: string;

  userId: string | null;

  durationFromPrevious: string | null;
}
