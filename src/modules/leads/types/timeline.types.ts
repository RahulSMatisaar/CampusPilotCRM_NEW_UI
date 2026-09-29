export interface TimelineItem {
  id: string;

  activityType: string;

  title: string;

  description: string;

  activityDate: string;

  referenceId: string | null;

  userName: string | null;

  userId: number | string | null;

  durationFromPrevious: string | null;

  /* =========================================================
     SYSTEM (Assignment / Reassignment)
  ========================================================= */

  previousOwnerId?: number | null;
  currentOwnerId?: number | null;
  previousOwnerName?: string | null;
  currentOwnerName?: string | null;

  /* =========================================================
     FOLLOW-UP
  ========================================================= */

  nextActionDate?: string | null;
  followUpType?: string | null;
  followUpStatus?: string | null;

  /* =========================================================
     STATUS CHANGE
  ========================================================= */

  statusName?: string | null;
  previousStatusName?: string | null;
  subStatusName?: string | null;
  previousSubStatusName?: string | null;

  /* =========================================================
     FREE TEXT
  ========================================================= */

  comment?: string | null;
  remark?: string | null;
}