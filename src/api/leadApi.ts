import axios from 'axios';

import { store } from '../store';
import { API_ENDPOINTS } from '../../config/endpoints';
import { ENV } from '../../config/env';

export interface GetLeadsParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

/* =========================================================
   DROPDOWN TYPES
========================================================= */

export interface DropdownOption {
  id: number;
  name: string;
  displayOrder?: number | null;
}

export interface DropdownProvider {
  success: boolean;
  error: string | null;
  data: DropdownOption[] | null;
}

export type DropdownResponse = Record<string, DropdownProvider>;

export const LEAD_DROPDOWN_KEYS = [
  'Users',
  'Caste',
  'State',
  'Course',
  'Shift',
  'Channel',
  'LeadStatus',
  'City',
  'District',
  'Taluka',
  'Source',
  'SubStatus',
  'Program',
  'DiplomaStream',
  'EntranceExam',
  'AdmissionType',
  'AdmissionCategory',
  'EscalationCall',
  'EnquiryFor',
  'DocumentType',
];

/* =========================================================
   FORM TYPES
========================================================= */

export interface AcademicPayload {
  tenthPercentage: number;
  twelthPercentage: number;
  diplomaPercentage: number;
  graduationPercentage: number;
  hscPcmTotal: number;
  hscPmsTotal: number;
  jeeScore: number;
  cetPcmScore: number;
  diplomaStreamId: number;
  entranceExamId: number;
  entranceExamPercentile: number;
  lastInstitute: string;
  comment: string;
}

export interface PreferencePayload {
  preferenceId: string;
  courseId: number;
  programIds: number[];
  shiftId: number;
  admissionTypeId: number;
  admissionCategoryId: number;
  escalationCallId: number;
}

export interface LeadJourneyPayload {
  channelId: number;
  sourceIds: number[];
  leadStatusMasterId: number;
  subStatusId: number;
  leadOwnerId: number;
  sendEmail: boolean;
  sendSms: boolean;
  enquiredForId: number;
  notes: string;
  uniqueSourceId: number;
  nextActionAt: string;
}

export interface LeadDocumentPayload {
  documentId: string;
  documentTypeId: number;
  originalFileName: string;
  storedFileName: string;
  fileUrl: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface LeadBasicPayload {
  studentName: string;
  studentMobile: string;
  parentMobile: string;
  email: string;
  stateId: number;
  cityId: number;
  districtId: number;
  talukaId: number;
  gender: number;
  remarks: string;
  casteId: number;
}

/* =========================================================
   CREATE PAYLOAD
========================================================= */

export interface CreateLeadPayload {
  leadBasic: LeadBasicPayload;
  academic: AcademicPayload;
  preferences: PreferencePayload[];
  leadJourney: LeadJourneyPayload;
  leadDocuments: LeadDocumentPayload[];
  submittedDocumentTypeIds: number[];
  submitDraft: boolean;
}

/* =========================================================
   UPDATE PAYLOAD
========================================================= */

export interface UpdateLeadPayload extends LeadBasicPayload {
  academic: AcademicPayload;
  preferences: PreferencePayload[];
  leadJourney: LeadJourneyPayload;
  leadDocuments: LeadDocumentPayload[];
  submittedDocumentTypeIds: number[];
}

/* =========================================================
   COMMON AUTH HEADER
========================================================= */

const getAuthHeaders = () => {
  const token = store.getState().auth.accessToken;

  return {
    Authorization: `Bearer ${token}`,
  };
};

/* =========================================================
   GET MULTIPLE DROPDOWNS
========================================================= */

export const getLeadDropdowns = async (): Promise<DropdownResponse> => {
  const response = await axios.get<DropdownResponse>(
    `${ENV.LEAD_API_URL}/Dropdown/GetMultiple`,
    {
      params: {
        keys: LEAD_DROPDOWN_KEYS.join(','),
      },
      headers: getAuthHeaders(),
    },
  );

  return response.data;
};

/* =========================================================
   CREATE LEAD
========================================================= */

export const createLead = (payload: CreateLeadPayload) => {
  return axios.post(
    `${ENV.LEAD_API_URL}/Leads/Create`,
    payload,
    {
      headers: getAuthHeaders(),
    },
  );
};

/* =========================================================
   UPDATE LEAD
========================================================= */

export const updateLead = (
  leadId: string | number,
  payload: UpdateLeadPayload,
) => {
  return axios.put(
    `${ENV.LEAD_API_URL}/Leads/UpdateLead/${leadId}`,
    payload,
    {
      headers: getAuthHeaders(),
    },
  );
};

/* =========================================================
   EXISTING LEAD APIs
========================================================= */

export const getAssignedLeads = (
  params: GetLeadsParams,
) => {
  return axios.get(
    API_ENDPOINTS.LEADS.GET_ASSIGNED,
    {
      params,
      headers: getAuthHeaders(),
    },
  );
};

export const getAssignedLeadsCount = (
  params: GetLeadsParams = {},
) => {
  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`,
    {
      params,
      headers: getAuthHeaders(),
    },
  );
};

export const getLeadStatusCounts = (
  params: GetLeadsParams = {},
) => {
  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadStatusCounts/status-counts`,
    {
      params,
      headers: getAuthHeaders(),
    },
  );
};

export const getLeadById = (leadId: string) => {
  return axios.get(
    `${API_ENDPOINTS.LEADS.GET_BY_ID}/${leadId}`,
    {
      headers: getAuthHeaders(),
    },
  );
};

export interface GetTimelineParams {
  leadId: string;
  startDate?: string;
  endDate?: string;
  activityTypes?: string;
}

export const getLeadTimeline = ({
  leadId,
  startDate,
  endDate,
  activityTypes,
}: GetTimelineParams) => {
  return axios.get(
    `${API_ENDPOINTS.LEADS.GET_TIMELINE}/${leadId}`,
    {
      params: {
        startDate,
        endDate,
        activityTypes,
      },
      headers: getAuthHeaders(),
    },
  );
};