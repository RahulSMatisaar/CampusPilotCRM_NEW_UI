export interface Lead {
  id: string;
  leadCode: string;

  studentName: string;
  studentMobile: string;
  email: string;

  status: string;
  subStatus: string;

  channelName: string;
  leadOwner: string;

  followupComment: string;
  nextFollowupDate: string | null;

  leadAgeInDays: number;
  timelineCount: number;

  sources: string[];
  programs: string[];
  programName?: string | null;
  courseNames?: string[];
}

export interface LeadStatusCount {
  status: string;
  count: number;
}

export interface LeadDateCount {
  label: string;
  count: number;
}

export interface LeadsResponse {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;

  statusCounts: LeadStatusCount[];
  dateCounts: LeadDateCount[];

  items: Lead[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  errors: string[] | null;
}