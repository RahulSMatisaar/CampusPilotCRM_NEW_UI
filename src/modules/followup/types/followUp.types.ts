export interface FollowUpLead {
  id: number | string;
  studentName?: string;
  studentMobile?: string;
  email?: string | null;
  status?: string;
  leadOwnerId?: number;
  leadOwner?: string;
  preferredCourse?: string;
  programs?: string[];
}

export interface FollowUp {
  id: number | string;
  leadId: number | string;
  communicationTypeId: number | null;
  communicationTypeName: string | null;
  remark: string;
  scheduledDate: string;
  scheduledTime: string;
  assignedTo: number;
  createdAt?: string;
  isRescheduled?: boolean;
  completionRemark?: string | null;
  doneRemark?: string | null;
  completedAt?: string | null;
  doneAt?: string | null;
  updatedAt?: string | null;
  rescheduleReason?: string | null;
  rescheduleHistory?: any[];
  statusId: number;
  status: string;
  lead?: FollowUpLead;
}

export interface FollowUpPage {
  data: FollowUp[];
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  meta?: {
    statusCounts?: Array<{ status: string; count: number }>;
    dateCounts?: Array<{ 
      date: string; 
      count: number; 
      statusCounts?: Array<{ status: string; count: number }> 
    }>;
  };
}

export interface CreateFollowUpPayload {
  leadId: number | string;
  communicationTypeId: number;
  scheduledDate: string;
  scheduledTime: string;
  assignedTo: number;
  remark: string;
}
