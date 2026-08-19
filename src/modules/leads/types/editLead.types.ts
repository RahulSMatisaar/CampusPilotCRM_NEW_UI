export interface Lead {
  id: string;

  leadCode: string;

  studentName: string;

  studentMobile: string;

  parentMobile: string;

  email: string;

  gender: string | null;

  stateName: string | null;

  cityName: string | null;

  districtName: string | null;

  talukaName: string | null;

  casteName: string | null;

  leadActivityCount: number;

  counselorActivityCount: number;

  leadHistoryCount: number;

  leadStatusJourneyCount: number;

  emailCount: number;

  whatsppCount: number;

  timelineCount: number;

  leadAgeInDays: number;

  sources: string[];

  uniqueSource: string | null;

  status: string;

  subStatus: string;

  channelName: string;

  leadOwnerId: string;

  leadOwner: string;

  previousLeadOwnerId: string | null;

  previousLeadOwner: string | null;

  followupComment: string;

  nextFollowupDate: string | null;

  preferredCourse: string | null;

  programs: string[];

  shift: string | null;

  createdAt: string;

  updatedAt: string;
}

export interface LeadStatusCount {
  status: string;

  count: number;
}