// api/leadApi.ts

import axios from 'axios';
import { store } from '../store';
import { API_ENDPOINTS } from '../../config/endpoints';
import { ENV } from '../../config/env';
import { CacheManager, CACHE_KEYS, CACHE_TTL } from '../services/cache';

/* =========================================================
   AUTH HEADERS
========================================================= */

const getAuthHeaders = () => {
  const token = store.getState().auth.accessToken;
  return { Authorization: `Bearer ${token}` };
};

/* =========================================================
   DROPDOWN TYPES & KEYS
========================================================= */

export interface DropdownOption {
  id: number | string;
  name: string;
  displayOrder?: number | null;
}

export interface DropdownProvider {
  success?: boolean;
  error?: string | null;
  data?: DropdownOption[] | null;
}

export type DropdownResponse = Record<string, DropdownProvider>;

export const LEAD_DROPDOWN_KEYS = [
  'Users', 'Caste', 'State', 'Program', 'Shift', 'Channel',
  'LeadStatus', 'EnquiryFor', 'Expertise', 'Gender',
];

export const DOCUMENT_DROPDOWN_KEYS = [
  'AdmissionCategory', 'AdmissionType', 'DocumentStatus', 'UniqueSource', 'DocumentSubmitted',
];

/* =========================================================
   NORMALIZER
========================================================= */

export const normalizeDropdown = (raw: any): DropdownOption[] => {
  if (!raw) return [];
  let items: any[] = [];

  if (Array.isArray(raw)) items = raw;
  else if (Array.isArray(raw?.data?.data)) items = raw.data.data;
  else if (Array.isArray(raw?.data?.items)) items = raw.data.items;
  else if (Array.isArray(raw?.data)) items = raw.data;
  else if (Array.isArray(raw?.items)) items = raw.items;
  else if (typeof raw === 'object') {
    if (('success' in raw || 'error' in raw) && !Array.isArray((raw as any).data)) return [];
    items = Object.entries(raw).map(([k, v]) => ({ id: k, name: String(v) }));
  }

  return items.filter(Boolean).map((item, idx): DropdownOption => {
    if (typeof item === 'string' || typeof item === 'number') return { id: String(item), name: String(item) };
    
    const id = item?.id ?? item?.Id ?? item?.subStatusId ?? item?.courseId ?? item?.programId ?? item?.districtId ?? item?.stateId ?? idx + 1;
    const name = item?.name ?? item?.Name ?? item?.subStatusName ?? item?.courseName ?? item?.programName ?? item?.districtName ?? item?.stateName ?? String(id);
    
    return { id, name: String(name) };
  });
};

/* =========================================================
   GET DROPDOWNS
========================================================= */

export const getLeadDropdowns = async (options?: { forceRefresh?: boolean }): Promise<DropdownResponse> => {
  const cacheKey = CACHE_KEYS.leadDropdowns();
  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownResponse>(cacheKey);
    if (cached.data && !cached.isStale) return cached.data;
  }

  try {
    const [mainResponse, docResponse] = await Promise.all([
      axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/GetMultiple`, { params: { keys: LEAD_DROPDOWN_KEYS.join(',') }, headers: getAuthHeaders() }).catch(() => ({ data: {} })),
      axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/GetMultiple`, { params: { keys: DOCUMENT_DROPDOWN_KEYS.join(',') }, headers: getAuthHeaders() }).catch(() => ({ data: {} })),
    ]);

    const mainRaw = mainResponse.data?.data ?? mainResponse.data ?? {};
    const docRaw = docResponse.data?.data ?? docResponse.data ?? {};
    const normalized: DropdownResponse = {};

    Object.keys(mainRaw).forEach((key) => {
      normalized[key] = { success: mainRaw[key]?.success ?? true, error: mainRaw[key]?.error ?? null, data: normalizeDropdown(mainRaw[key]) };
    });
    Object.keys(docRaw).forEach((key) => {
      normalized[key] = { success: docRaw[key]?.success ?? true, error: docRaw[key]?.error ?? null, data: normalizeDropdown(docRaw[key]) };
    });

    CacheManager.set(cacheKey, normalized, CACHE_TTL.STATIC_METADATA);
    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownResponse>(cacheKey);
    if (cached.data) return cached.data;
    throw err;
  }
};

/* =========================================================
   CASCADING LOOKUP
========================================================= */

export const getLookupDropdown = async (type: string, parentId: number | string, options?: { forceRefresh?: boolean }): Promise<DropdownOption[]> => {
  if (!parentId || parentId === 0 || parentId === '0') return [];
  const cacheKey = CACHE_KEYS.lookupDropdown(type, parentId);
  
  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data && !cached.isStale) return cached.data;
  }

  try {
    const response = await axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/lookup/${type}`, { params: { parentId }, headers: getAuthHeaders() });
    const normalized = normalizeDropdown(response.data?.data ?? response.data ?? []);
    CacheManager.set(cacheKey, normalized, CACHE_TTL.LOOKUP_METADATA);
    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data) return cached.data;
    return [];
  }
};

/* =========================================================
   SUBSTATUS
========================================================= */

export const getSubStatusesForStatus = async (statusId: number | string, options?: { forceRefresh?: boolean }): Promise<DropdownOption[]> => {
  if (!statusId || statusId === 0 || statusId === '0') return [];
  const cacheKey = CACHE_KEYS.subStatuses(statusId);

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data && !cached.isStale) return cached.data;
  }

  try {
    const response = await axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/lookup/SubStatus`, { params: { parentId: statusId }, headers: getAuthHeaders() });
    const normalized = normalizeDropdown(response.data?.data ?? response.data);
    CacheManager.set(cacheKey, normalized, CACHE_TTL.LOOKUP_METADATA);
    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data) return cached.data;
    return [];
  }
};

/* =========================================================
   PAYLOAD TYPES
========================================================= */

export interface AcademicPayload {
  tenthPercentage: number | null;
  twelthPercentage: number | null;
  diplomaPercentage: number | null;
  graduationPercentage: number | null;
  hscPcmTotal: number | null;
  hscPmsTotal: number | null;
  jeeScore: number | null;
  cetPcmScore: number | null;
  diplomaStreamId: number | null;
  entranceExamId: number | null;
  entranceExamPercentile: number | null;
  lastInstitute: string;
  comment: string;
}

export interface PreferencePayload {
  preferenceId: string | null;
  programId?: number | null;
  courseIds?: number[];
  programIds?: number[];
  courseId?: number;
  shiftId: number | null;
  admissionTypeId: number | null;
  admissionCategoryId: number | null;
  escalationCallId: number | null;
}

export interface LeadJourneyPayload {
  channelId: number | null;
  sourceIds: number[];
  leadStatusMasterId: number;
  subStatusId: number;
  leadOwnerId: number;
  sendEmail: boolean;
  sendSms: boolean;
  enquiredForId: number | null;
  notes: string;
  uniqueSourceId: number | null;
  nextActionAt: string | null;
}

export interface LeadDocumentPayload {
  documentId: string | null;
  documentTypeId: number | null;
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

export interface CreateLeadPayload {
  studentName: string;
  studentMobile: string;
  parentMobile: string;
  email: string;
  stateId: number;
  cityId: number;
  districtId: number;
  talukaId: number;
  casteId: number;
  gender: number;
  remarks: string;
  academic: AcademicPayload;
  preferences: PreferencePayload[];
  leadJourney: LeadJourneyPayload;
  leadDocuments: LeadDocumentPayload[];
  submittedDocumentTypeIds: number[];
}

export interface UpdateLeadPayload {
  leadBasic: LeadBasicPayload;
  academic: AcademicPayload;
  preferences: PreferencePayload[];
  leadJourney: LeadJourneyPayload;
  leadDocuments: LeadDocumentPayload[];
  submittedDocumentTypeIds: number[];
}

/* =========================================================
   CREATE / UPDATE LEAD
========================================================= */

export const createLead = (payload: CreateLeadPayload) => {
  const cleanedPreferences = Array.isArray(payload.preferences)
    ? payload.preferences.map((p) => ({
        preferenceId: null,
        programId: p.programId || p.programIds?.[0] || null,
        courseIds: p.courseIds && p.courseIds.length > 0 ? p.courseIds : (p.courseId ? [p.courseId] : []),
        shiftId: p.shiftId || null,
        admissionTypeId: p.admissionTypeId || null,
        admissionCategoryId: p.admissionCategoryId || null,
        escalationCallId: p.escalationCallId || null,
      }))
    : [];

  const body = {
    studentName: payload.studentName,
    studentMobile: payload.studentMobile,
    parentMobile: payload.parentMobile,
    email: payload.email,
    stateId: payload.stateId,
    cityId: payload.cityId,
    districtId: payload.districtId,
    talukaId: payload.talukaId,
    casteId: payload.casteId,
    gender: payload.gender,
    remarks: payload.remarks,
    academic: {
      ...payload.academic,
      diplomaStreamId: payload.academic.diplomaStreamId || null,
      entranceExamId: payload.academic.entranceExamId || null,
    },
    preferences: cleanedPreferences,
    leadJourney: payload.leadJourney,
    leadDocuments: payload.leadDocuments,
    submittedDocumentTypeIds: payload.submittedDocumentTypeIds,
  };

  // console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  // console.log('[leadApi.createLead] POST /Leads/Create Request:');
  // console.log('  » URL:', API_ENDPOINTS.LEADS.CREATE);
  // console.log('  » Status (leadStatusMasterId):', body.leadJourney?.leadStatusMasterId);
  // console.log('  » SubStatus (subStatusId):', body.leadJourney?.subStatusId);
  // console.log('  » Lead Owner (leadOwnerId):', body.leadJourney?.leadOwnerId);
  // console.log('  » Full leadJourney:', JSON.stringify(body.leadJourney, null, 2));
  // console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return axios.post(
    API_ENDPOINTS.LEADS.CREATE,
    body,
    {
      headers:
        getAuthHeaders(),
    },
  ).then(res => {
    console.log('[leadApi.createLead] SUCCESS:', res.status, res.data);
    CacheManager.invalidateLeads();
    return res;
  }).catch(err => {
    console.error('[leadApi.createLead] FAILED:', {
      status: err?.response?.status,
      statusText: err?.response?.statusText,
      data: err?.response?.data,
      sentStatusId: body.leadJourney?.leadStatusMasterId,
      sentSubStatusId: body.leadJourney?.subStatusId,
    });
    throw err;
  });
};

/* =========================================================
   UPDATE LEAD
========================================================= */

export const updateLead = (
  leadId: string | number,
  payload: UpdateLeadPayload,
) => {
  return axios.put(
    `${API_ENDPOINTS.LEADS.UPDATE}/${leadId}`,
    payload,
    {
      headers:
        getAuthHeaders(),
    },
  ).then(res => {
    CacheManager.invalidateLead(leadId);
    return res;
  });
};

/* =========================================================
   EXISTING APIs
========================================================= */

export interface GetLeadsParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  signal?: AbortSignal;
}

export const isCurrentUserAdmin = (): boolean => {
  const user = store.getState().auth.user;
  const roleValues = [
    ...(Array.isArray(user?.roles) ? user.roles : []),
    ...(Array.isArray(user?.userTypes) ? user.userTypes : []),
  ];
  return roleValues.some(value =>
    /(^|[^a-z])(admin|administrator|superadmin)([^a-z]|$)/i.test(String(value)),
  );
};

export const getAssignedLeads = (
  params: GetLeadsParams,
) => {
  const { signal, ...restParams } = params;
  return axios.get(
    API_ENDPOINTS.LEADS.GET_ASSIGNED,
    {
      params: restParams,
      headers:
        getAuthHeaders(),
      signal,
    },
  );
};

export const getAssignedLeadsCount = (
  params: GetLeadsParams = {},
) => {
  const user = store.getState().auth.user;
  const loginId = user?.loginId;
  const isAdmin = isCurrentUserAdmin();
  if (loginId === undefined || loginId === null) {
    throw new Error(
      'Cannot fetch assigned lead count because the authenticated user login ID is unavailable.',
    );
  }

  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`,
    {
      params: {
        PageNumber: params.pageNumber ?? 1,
        PageSize: params.pageSize ?? 100,
        UserId: loginId,
        ...(!isAdmin ? { AssignedTo: loginId } : {}),
        ...(isAdmin ? { IsAdmin: true } : { AssignmentStatus: 'Assigned' }),
        ...(params.search?.trim()
          ? { Search: params.search.trim() }
          : {}),
        ...(params.status && params.status !== 'All'
          ? { Status: params.status }
          : {}),
      },
      headers:
        getAuthHeaders(),
    },
  );
};
/* =========================================================
   SEARCH LEADS  (/api/Leads)
   Backend scopes by JWT role automatically (Meilisearch).
========================================================= */

export interface SearchLeadsParams {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  courseId?: number;
  programId?: number;
  counsellorId?: number;
  pageNumber?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  signal?: AbortSignal;
}


export const searchLeads = (params: SearchLeadsParams) => {
  const cleanParams: Record<string, any> = {};
  if (params.search && params.search.trim()) {
    cleanParams.Search = params.search.trim();
  }
  if (params.status && params.status !== 'All') {
    cleanParams.Status = params.status;
  }
  cleanParams.PageNumber = params.pageNumber ?? 1;
  cleanParams.PageSize = params.pageSize ?? 50;
  if (params.sortBy) cleanParams.SortBy = params.sortBy;
  if (params.sortOrder) cleanParams.SortOrder = params.sortOrder;

  const url = `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUser`;
  console.log('SEARCH URL:', url);
  console.log('SEARCH PARAMS:', cleanParams);

  return axios.get(url, {
    params: cleanParams,
    headers: getAuthHeaders(),
    signal: params.signal,
  });
};

export const updateLead = (
  leadId: string | number,
  payload: UpdateLeadPayload,
) => {
  const body = {
    ...payload,
    preferences: Array.isArray(payload.preferences)
      ? payload.preferences.map((p) => ({
          preferenceId: p.preferenceId ?? null,
          programId: p.programId ?? p.programIds?.[0] ?? null,
          courseIds: p.courseIds?.length
            ? p.courseIds
            : p.courseId
              ? [p.courseId]
              : [],
          shiftId: p.shiftId || null,
          admissionTypeId: p.admissionTypeId || null,
          admissionCategoryId: p.admissionCategoryId || null,
          escalationCallId: p.escalationCallId || null,
        }))
      : [],
  };

  return axios
    .put(
      `${API_ENDPOINTS.LEADS.UPDATE}/${leadId}`,
      body,
      { headers: getAuthHeaders() },
    )
    .then((res) => {
      CacheManager.invalidateLead(leadId);
      try {
        const studentMobile = payload.leadBasic?.studentMobile;
        const parentMobile = payload.leadBasic?.parentMobile;
        if (studentMobile) {
          void import('../modules/calling/services/callSyncService').then(
            ({ callSyncService }) => {
              callSyncService.associateLeadByPhone(
                studentMobile,
                String(leadId),
              );
            },
          );
        }
        if (parentMobile) {
          void import('../modules/calling/services/callSyncService').then(
            ({ callSyncService }) => {
              callSyncService.associateLeadByPhone(
                parentMobile,
                String(leadId),
              );
            },
          );
        }
      } catch (assocErr) {
        console.warn(
          '[leadApi.updateLead] Failed to associate pending calls:',
          assocErr,
        );
      }
      return res;
    });
};

/* =========================================================
   EXISTING APIs
========================================================= */

export interface GetLeadsParams { pageNumber?: number; pageSize?: number; search?: string; status?: string; signal?: AbortSignal; }

export const isCurrentUserAdmin = (): boolean => {
  const user = store.getState().auth.user;
  const roleValues = [...(Array.isArray(user?.roles) ? user.roles : []), ...(Array.isArray(user?.userTypes) ? user.userTypes : [])];
  return roleValues.some((value) => /(^|[^a-z])(admin|administrator|superadmin)([^a-z]|$)/i.test(String(value)));
};

export const getAssignedLeads = (params: GetLeadsParams) => {
  const { signal, ...restParams } = params;
  return axios.get(API_ENDPOINTS.LEADS.GET_ASSIGNED, { params: restParams, headers: getAuthHeaders(), signal });
};

export const getAssignedLeadsCount = (params: GetLeadsParams = {}) => {
  const user = store.getState().auth.user;
  const loginId = user?.loginId;
  if (!loginId) throw new Error('Missing loginId');
  const isAdmin = isCurrentUserAdmin();
  return axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`, {
    params: {
      PageNumber: params.pageNumber ?? 1, PageSize: params.pageSize ?? 100, UserId: loginId,
      ...(!isAdmin ? { AssignedTo: loginId } : {}),
      ...(isAdmin ? { IsAdmin: true } : { AssignmentStatus: 'Assigned' }),
      ...(params.search?.trim() ? { Search: params.search.trim() } : {}),
      ...(params.status && params.status !== 'All' ? { Status: params.status } : {}),
    },
    headers: getAuthHeaders(),
  });
};

/* =========================================================
   FILTERED LEADS
========================================================= */

export type LeadFilterParams = Record<string, any> & {
  signal?: AbortSignal;
};

const buildAssignedLeadFilterQuery = (
  params: Record<string, any>,
): Record<string, any> => {
  const loginId = store.getState().auth.user?.loginId;

  if (loginId === undefined || loginId === null) {
    throw new Error('Authenticated user login ID is unavailable.');
  }

  const query: Record<string, any> = {
    ...params,
    UserId: loginId,
    ...(!isCurrentUserAdmin() && params.LeadOwnerId === undefined ? { AssignedTo: loginId } : {}),
    ...(isCurrentUserAdmin()
      ? { IsAdmin: true }
      : { AssignmentStatus: 'Assigned' }),
  };

  if (params.LeadOwnerId != null) {
    query.AssignedTo = params.LeadOwnerId;
  }
  delete query.LeadOwnerId;

  if (params.PreferredCourseId != null) {
    query.PreferredCourseIds = [params.PreferredCourseId];
    query.PreferredCourseOperator =
      params.PreferredCourseOperator ?? 'Equal To';
  }

  if (params.SourceId != null) {
    query.SourceIds = [params.SourceId];
  }

  Object.keys(query).forEach((key) => {
    if (query[key] === undefined || query[key] === null || query[key] === '') {
      delete query[key];
    }
  });

  return query;
};

export const getFilteredLeads = (params: LeadFilterParams) => {
  const { signal, ...filterParams } = params;

  return axios.get(API_ENDPOINTS.LEADS.GET_ASSIGNED, {
    params: buildAssignedLeadFilterQuery(filterParams),
    headers: getAuthHeaders(),
    signal,
    paramsSerializer: { indexes: null },
  });
};

export const getFilteredLeadsCount = (params: LeadFilterParams) => {
  const { signal: _signal, ...filterParams } = params;

  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`,
    {
      params: {
        ...buildAssignedLeadFilterQuery(filterParams),
        PageNumber: filterParams.PageNumber ?? 1,
        PageSize: filterParams.PageSize ?? 100,
      },
      headers: getAuthHeaders(),
      paramsSerializer: { indexes: null },
    },
  );
};

/* =========================================================
   SEARCH / STATUS COUNTS
========================================================= */

export interface SearchLeadsParams { search?: string; status?: string; fromDate?: string; toDate?: string; courseId?: number; programId?: number; counsellorId?: number; pageNumber?: number; pageSize?: number; sortBy?: string; sortOrder?: 'asc' | 'desc'; signal?: AbortSignal; }

export const searchLeads = (params: SearchLeadsParams) => {
  const cleanParams: Record<string, any> = {};
  if (params.search?.trim()) cleanParams.Search = params.search.trim();
  if (params.status && params.status !== 'All') cleanParams.Status = params.status;
  cleanParams.PageNumber = params.pageNumber ?? 1;
  cleanParams.PageSize = params.pageSize ?? 50;
  if (params.sortBy) cleanParams.SortBy = params.sortBy;
  if (params.sortOrder) cleanParams.SortOrder = params.sortOrder;

  return axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUser`, { params: cleanParams, headers: getAuthHeaders(), signal: params.signal });
};

/* =========================================================
   SEARCH LEAD BY PHONE (For In-Call Identification & Sync)
========================================================= */

export const searchLeadByPhone = async (phoneNumber: string) => {
  const cleanNumber = phoneNumber.replace(/\D/g, '');
  if (!cleanNumber) return null;

  const searchNumber =
    cleanNumber.length >= 10 ? cleanNumber.slice(-10) : cleanNumber;

  const cacheKey = `crm_phone_${searchNumber}`;
  const cached = CacheManager.get<any>(cacheKey);
  if (cached.data && !cached.isStale) {
    return cached.data;
  }

  try {
    let response;
    try {
      response = await searchLeads({
        search: searchNumber,
        pageNumber: 1,
        pageSize: 10,
      });
    } catch {
      response = await getAssignedLeads({
        search: searchNumber,
        pageNumber: 1,
        pageSize: 10,
      });
    }

    const leads =
      response.data?.data?.data ??
      response.data?.data?.items ??
      response.data?.data ??
      response.data?.items ??
      [];

    // Fallback: If not found in assigned leads, query full leads filter endpoint
    if (!Array.isArray(leads) || leads.length === 0) {
      try {
        const filterRes = await axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeads/filter`, {
          params: { Search: searchNumber, PageNumber: 1, PageSize: 10 },
          headers: getAuthHeaders(),
        });
        const filterLeads =
          filterRes.data?.data?.data ??
          filterRes.data?.data?.items ??
          filterRes.data?.data ??
          filterRes.data?.items ??
          [];
        if (Array.isArray(filterLeads) && filterLeads.length > 0) {
          leads.push(...filterLeads);
        }
      } catch {}
    }

    if (Array.isArray(leads) && leads.length > 0) {
      const match = leads.find((l: any) => {
        const studentMobile = (l.studentMobile || '').replace(/\D/g, '');
        const parentMobile = (l.parentMobile || '').replace(/\D/g, '');
        return (
          (studentMobile &&
            (studentMobile.endsWith(searchNumber) ||
              searchNumber.endsWith(studentMobile))) ||
          (parentMobile &&
            (parentMobile.endsWith(searchNumber) ||
              searchNumber.endsWith(parentMobile)))
        );
      });
      if (match) {
        CacheManager.set(cacheKey, match, 300);
        return match;
      }
      return null;
    }
    return null;
  } catch (error) {
    if (cached.data) {
      return cached.data;
    }
    console.warn('[searchLeadByPhone] error:', error);
    return null;
  }
};

export const getLeadStatusCounts = async (params: GetLeadsParams = {}, options?: { forceRefresh?: boolean }) => {
  const cacheKey = CACHE_KEYS.statusCounts(params as any);
  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) return { data: cached.data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
  }
  try {
    const response = await axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeadStatusCounts/status-counts`, { params, headers: getAuthHeaders() });
    if (response?.data) CacheManager.set(cacheKey, response.data, CACHE_TTL.STATUS_COUNTS);
    return response;
  } catch (error) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data) return { data: cached.data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    throw error;
  }
};

/* =========================================================
   LEAD DETAIL / TIMELINE
========================================================= */

export const getLeadById = async (leadId: string, options?: { forceRefresh?: boolean }) => {
  const cacheKey = CACHE_KEYS.leadDetail(leadId);
  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) return { data: cached.data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
  }
  try {
    const response = await axios.get(`${API_ENDPOINTS.LEADS.GET_BY_ID}/${leadId}`, { headers: getAuthHeaders() });
    if (response?.data) CacheManager.set(cacheKey, response.data, CACHE_TTL.LEAD_DETAIL);
    return response;
  } catch (error) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data) return { data: cached.data, status: 200, statusText: 'OK', headers: {}, config: {} as any };
    throw error;
  }
};

export interface GetLeadTimelineParams {
  leadId: string | number;
  startDate?: string;
  endDate?: string;
  activityTypes?: string;
}

export const getLeadTimeline = ({
  leadId,
  startDate,
  endDate,
  activityTypes,
}: GetLeadTimelineParams) =>
  axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetTimeline/GetTimeline/${leadId}`,
    {
      params: {
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(activityTypes ? { activityTypes } : {}),
      },
      headers: getAuthHeaders(),
    },
  );

/* =========================================================
   STATUS UPDATE / COUNSELLOR / REFER / OWNERSHIP
========================================================= */

export interface UpdateLeadStatusRequest { leadId: string; leadStatusId: number; subStatusId: number; changedBy: number; nextActionAt?: string | null; remarks: string; }

export const updateLeadStatus = (payload: UpdateLeadStatusRequest) =>
  axios.put(`${ENV.LEAD_API_URL}/Leads/UpdateLeadStatus`, payload, { headers: getAuthHeaders() })
    .then(res => { CacheManager.invalidateLead(payload.leadId); return res; });

export interface MatchingCounsellor { loginId: number; personId: number; name: string; isMatching: boolean; capacity: number | null; assignedLeads: number; activeLeads: number; pendingLeads: number; utilization: number; capacityStatus: string; }

export const getMatchingCounsellors = async (leadId: string | number): Promise<MatchingCounsellor[]> => {
  const response = await axios.post<any>(`${ENV.LEAD_API_URL}/Counselor/matching-counsellors`, { leadIds: [String(leadId)] }, { headers: getAuthHeaders() });
  const raw = response.data;
  const list = Array.isArray(raw) ? raw : raw?.data;
  return Array.isArray(list) ? list : [];
};

export interface ReferLeadRequest { leadId: string; leadOwnerId: number; previousLeadOwnerId: number; comment: string; }

export const referLead = (payload: ReferLeadRequest) =>
  axios.post(`${ENV.LEAD_API_URL}/Leads/ReferLead`, payload, { headers: getAuthHeaders() })
    .then(res => { CacheManager.invalidateLead(payload.leadId); return res; });

export interface OwnershipHistory { currentOwner: { id?: number; name?: string; from?: string; [key: string]: any; } | null; previousOwners: Array<{ [key: string]: any }>; }

export const getOwnershipHistory = async (leadId: string | number): Promise<OwnershipHistory> => {
  const response = await axios.get<any>(`${ENV.LEAD_API_URL}/Leads/GetOwnershipHistory/${leadId}/ownership-history`, { headers: getAuthHeaders() });
  const raw = response.data?.data ?? response.data ?? {};
  return { currentOwner: raw?.currentOwner ?? null, previousOwners: Array.isArray(raw?.previousOwners) ? raw.previousOwners : [] };
};

/* =========================================================
   SAVED FILTERS
========================================================= */

export const createSavedFilter = (payload: {
  filterName: string;
  visibleUserIds: number[];
  filter: Record<string, any>;
}) =>
  axios.post(
    `${ENV.LEAD_API_URL}/Leads/CreateSavedFilter/saved-filters`,
    payload,
    { headers: getAuthHeaders() },
  );

export const getSavedFilters = () =>
  axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLoadSavedFilters/saved-filters/load`,
    { headers: getAuthHeaders() },
  );

export const getSavedFilterById = (id: string | number) =>
  axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetSavedFilterById/saved-filters/${id}`,
    { headers: getAuthHeaders() },
  );