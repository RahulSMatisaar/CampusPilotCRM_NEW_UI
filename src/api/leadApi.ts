// api/leadApi.ts
//
// MERGED FILE
//  - Base: the multi-role app (manager / admin helpers, saved-filter update/delete, quick lead ...)
//  - Brought in from the production (counsellor-only) app: the Program -> Course change
//    (dropdown keys, preference payload), call association after create / update,
//    the wider phone search, and the looser lead-filter parameters.
//
// 2024-06 FIXES (search for "// FIX:"):
//  - updateLead / createLead: force Content-Type: application/json
//  - updateLead / createLead: sanitize body (drop undefined / NaN / Infinity)
//  - updateLead: guard against unresolved API_ENDPOINTS.LEADS.UPDATE
//  - updateLead: strip server-echoed leadDocuments from the PUT body
//  - updateLead / createLead: log resolved URL + body size + full error shape

import axios, { AxiosError, AxiosResponse } from 'axios';
import { store } from '../store';
import { API_ENDPOINTS } from '../../config/endpoints';
import { ENV } from '../../config/env';
import { CacheManager, CACHE_KEYS, CACHE_TTL } from '../services/cache';
import { resolveUserRole } from '../roles/resolveRole';
import { getTokenRoles } from '../roles/tokenRoles';

/* =========================================================
   AUTH HEADERS
========================================================= */

// FIX: pin Content-Type on every request so a stray multipart/form-data
// default from another call can't leak into the PUT and cause Network Error.
const getAuthHeaders = (): Record<string, string> => {
  const token = store.getState().auth.accessToken;
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

// FIX: recursive sanitizer — drops undefined / NaN / Infinity / functions
// so JSON.stringify cannot produce invalid values that break the PUT.
const sanitizeJsonBody = <T>(value: T): T => {
  if (value === null) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonBody(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && !Number.isFinite(v)) continue;
      if (typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeJsonBody(v);
    }
    return out as T;
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return undefined as unknown as T;
  }
  return value;
};

const estimateBytes = (value: unknown): number => {
  try {
    return JSON.stringify(value).length;
  } catch {
    return -1;
  }
};

/* =========================================================
   PAYLOAD SANITIZER
=========================================================
   Recursively drops:
     - undefined
     - NaN / Infinity (JSON.stringify turns NaN into null; some backends
       reject that, and it makes debugging impossible)
     - functions and symbols (never valid in JSON)
   Leaves null, numbers, strings, booleans, arrays, plain objects intact.
========================================================= */

const sanitizeJsonBody = <T>(value: T): T => {
  if (value === null) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonBody(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && !Number.isFinite(v)) continue; // NaN, Infinity
      if (typeof v === 'function' || typeof v === 'symbol') continue;
      out[k] = sanitizeJsonBody(v);
    }
    return out as T;
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return undefined as unknown as T;
  }
  return value;
};

const estimateBytes = (value: unknown): number => {
  try {
    return JSON.stringify(value).length;
  } catch {
    return -1;
  }
};

/* =========================================================
   DROPDOWN TYPES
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

/* =========================================================
   LEAD FORM DROPDOWN KEYS
========================================================= */

export const LEAD_DROPDOWN_KEYS = [
  'Users', 'Caste', 'State', 'Program', 'Course', 'Shift', 'Channel',
  'LeadStatus', 'EnquiryFor', 'Expertise', 'Gender', 'DiplomaStream', 'EntranceExam',
];

export const DOCUMENT_DROPDOWN_KEYS = [
  'AdmissionCategory',
  'AdmissionType',
  'DocumentStatus',
  'UniqueSource',
  'DocumentSubmitted',
];

/* =========================================================
   NORMALIZER
========================================================= */

export const normalizeDropdown = (raw: any): DropdownOption[] => {
  if (!raw) return [];

  let items: any[] = [];

  if (Array.isArray(raw)) {
    items = raw;
  } else if (Array.isArray(raw?.data?.data)) {
    items = raw.data.data;
  } else if (Array.isArray(raw?.data?.items)) {
    items = raw.data.items;
  } else if (Array.isArray(raw?.data)) {
    items = raw.data;
  } else if (Array.isArray(raw?.items)) {
    items = raw.items;
  } else if (typeof raw === 'object') {
    if ('success' in raw || 'error' in raw || 'data' in raw) {
      return [];
    }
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
   GET MULTIPLE DROPDOWNS
========================================================= */

const getGenderDropdown = async (): Promise<DropdownProvider> => {
  try {
    const response = await axios.get<any>(
      `${ENV.LEAD_API_URL}/Dropdown/GetMultiple`,
      {
        params: { keys: 'Gender' },
        headers: getAuthHeaders(),
      },
    );

    const raw = response.data?.data ?? response.data ?? {};
    const provider = raw?.Gender ?? raw?.gender;
    const list = Array.isArray(provider) ? provider : provider?.data;

    if (!Array.isArray(list)) {
      console.warn(
        '[getGenderDropdown] No gender list returned',
        provider?.error ?? '',
      );
      return { success: false, error: provider?.error ?? null, data: [] };
    }

    return {
      success: provider?.success ?? true,
      error: provider?.error ?? null,
      data: normalizeDropdown(list),
    };
  } catch (err: any) {
    console.warn(
      '[getGenderDropdown] failed:',
      err?.response?.status,
      err?.response?.data?.message ?? err?.message,
    );
    return { success: false, error: 'Gender request failed', data: [] };
  }
};

export const getLeadDropdowns = async (options?: {
  forceRefresh?: boolean;
}): Promise<DropdownResponse> => {
  const cacheKey = CACHE_KEYS.leadDropdowns();

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownResponse>(cacheKey);
    if (cached.data && !cached.isStale) {
      return cached.data;
    }
  }

  try {
    let failures = 0;
    const safe = (request: Promise<any>) =>
      request.catch(() => {
        failures += 1;
        return { data: {} };
      });

    const [mainResponse, docResponse, genderProvider] = await Promise.all([
      safe(
        axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/GetMultiple`, {
          params: { keys: LEAD_DROPDOWN_KEYS.join(',') },
          headers: getAuthHeaders(),
        }),
      ),
      safe(
        axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/GetMultiple`, {
          params: { keys: DOCUMENT_DROPDOWN_KEYS.join(',') },
          headers: getAuthHeaders(),
        }),
      ),
      getGenderDropdown(),
    ]);

    if (failures >= 2) {
      throw new Error('Dropdowns could not be loaded');
    }

    const mainRaw = mainResponse.data?.data ?? mainResponse.data ?? {};
    const docRaw = docResponse.data?.data ?? docResponse.data ?? {};

    const normalized: DropdownResponse = {};

    [mainRaw, docRaw].forEach((raw) => {
      Object.keys(raw).forEach((key) => {
        const provider = raw[key];
        normalized[key] = {
          success: provider?.success ?? true,
          error: provider?.error ?? null,
          data: normalizeDropdown(provider),
        };
      });
    });

    normalized.Gender = genderProvider;

    CacheManager.set(cacheKey, normalized, CACHE_TTL.STATIC_METADATA);

    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownResponse>(cacheKey);
    if (cached.data) {
      return cached.data;
    }
    throw err;
  }
};

export const getAllCourses = async (options?: { forceRefresh?: boolean }): Promise<DropdownOption[]> => {
  const cacheKey = CACHE_KEYS.lookupDropdown('Course', 'all');

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data && !cached.isStale) return cached.data;
  }

  try {
    const response = await axios.get<any>(`${ENV.LEAD_API_URL}/Dropdown/GetMultiple`, {
      params: { keys: 'Course' },
      headers: getAuthHeaders(),
    });
    const raw = response.data?.data ?? response.data ?? {};
    const normalized = normalizeDropdown(raw?.Course ?? raw);
    CacheManager.set(cacheKey, normalized, CACHE_TTL.STATIC_METADATA);
    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data) return cached.data;
    return [];
  }
};

/* =========================================================
   CASCADING LOOKUP
========================================================= */

export const getLookupDropdown = async (
  type: string,
  parentId: number | string,
  options?: { forceRefresh?: boolean },
): Promise<DropdownOption[]> => {
  if (
    parentId === null ||
    parentId === undefined ||
    parentId === 0 ||
    parentId === '0' ||
    parentId === ''
  ) {
    return [];
  }

  const cacheKey = CACHE_KEYS.lookupDropdown(type, parentId);

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data && !cached.isStale) {
      return cached.data;
    }
  }

  try {
    const response = await axios.get<any>(
      `${ENV.LEAD_API_URL}/Dropdown/lookup/${type}`,
      {
        params: { parentId },
        headers: getAuthHeaders(),
      },
    );

    const raw = response.data?.data ?? response.data ?? [];
    const normalized = normalizeDropdown(raw);

    CacheManager.set(cacheKey, normalized, CACHE_TTL.LOOKUP_METADATA);

    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data) {
      return cached.data;
    }
    console.error(`[getLookupDropdown] ${type} failed`, err);
    return [];
  }
};

/* =========================================================
   SUBSTATUS
========================================================= */

export const getSubStatusesForStatus = async (
  statusId: number | string,
  options?: { forceRefresh?: boolean },
): Promise<DropdownOption[]> => {
  if (!statusId || statusId === 0 || statusId === '0') {
    return [];
  }

  const cacheKey = CACHE_KEYS.subStatuses(statusId);

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data && !cached.isStale) {
      return cached.data;
    }
  }

  try {
    const response = await axios.get<any>(
      `${ENV.LEAD_API_URL}/Dropdown/lookup/SubStatus`,
      {
        params: { parentId: statusId },
        headers: getAuthHeaders(),
      },
    );

    const normalized = normalizeDropdown(response.data?.data ?? response.data);

    CacheManager.set(cacheKey, normalized, CACHE_TTL.LOOKUP_METADATA);

    return normalized;
  } catch (err) {
    const cached = CacheManager.get<DropdownOption[]>(cacheKey);
    if (cached.data) {
      return cached.data;
    }
    console.error('[getSubStatusesForStatus] failed', err);
    return [];
  }
};

/* =========================================================
   FORM PAYLOAD TYPES
========================================================= */

export interface AcademicPayload {
  tenthPercentage: number | null;
  twelthPercentage: number | null;
  diplomaPercentage: number | null;
  graduationPercentage: number | null;
  hscPcmTotal: number | null;
  hscPmsTotal: number | null;
  jeeAttemptStatus?: string | null;
  jeeScore: number | null;
  cetPcmScore: number | null;
  diplomaStreamId: number | null;
  entranceExamId: number | null;
  entranceExamPercentile: number | null;
  lastInstitute: string;
  comment: string;
}

export interface PreferencePayload {
  preferenceId: number | null;
  programId?: number | null;
  courseIds?: number[];
  programIds?: number[];
  courseId?: number;
  shiftId: number | null;
  admissionTypeId: number | null;
  admissionCategoryId: number | null;
  admissionCategoryIds?: number[];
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
  campaignId?: number | null;
  nextActionAt: string | null;
}

export interface LeadDocumentPayload {
  documentId: string | number | null;
  documentTypeId: number | null;
  documentPurpose?: string;
  originalFileName: string;
  storedFileName: string;
  fileUrl: string;
  contentType: string;
  fileSize: number | null;
  uploadedAt: string | null;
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
   CALL ASSOCIATION
========================================================= */

export const createLead = (payload: CreateLeadPayload) => {
  const cleanedPreferences = Array.isArray(payload.preferences)
    ? payload.preferences.map((p) => {
        const categoryIds = Array.isArray(p.admissionCategoryIds)
          ? p.admissionCategoryIds.map(Number).filter((id) => Number.isFinite(id) && id > 0)
          : p.admissionCategoryId
            ? [Number(p.admissionCategoryId)].filter((id) => Number.isFinite(id) && id > 0)
            : [];
        return {
          preferenceId: null,
          programId: p.programId || p.programIds?.[0] || null,
          courseIds: p.courseIds && p.courseIds.length > 0 ? p.courseIds : (p.courseId ? [p.courseId] : []),
          shiftId: p.shiftId || null,
          admissionTypeId: p.admissionTypeId || null,
          admissionCategoryId: categoryIds[0] || p.admissionCategoryId || null,
          admissionCategoryIds: categoryIds,
          escalationCallId: p.escalationCallId || null,
        };
      })
    : [];

  // FIX: sanitize the create body too (drops undefined / NaN / Infinity)
  const body = sanitizeJsonBody({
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
    preferences: normalizePreferencesForApi(payload.preferences, {
      keepPreferenceId: false,
    }),
    leadJourney: payload.leadJourney,
    leadDocuments: payload.leadDocuments,
    submittedDocumentTypeIds: payload.submittedDocumentTypeIds,
  });

  // FIX: diagnostics
  console.log('[leadApi.createLead] POST', API_ENDPOINTS.LEADS.CREATE, 'bytes:', estimateBytes(body));

  console.log('[leadApi.createLead] POST', API_ENDPOINTS.LEADS.CREATE, 'bytes:', estimateBytes(body)); // FIX: diagnostics

  return axios
    .post(API_ENDPOINTS.LEADS.CREATE, body, { headers: getAuthHeaders() })
    .then(async (res) => {
      console.log('[leadApi.createLead] SUCCESS:', res.status, res.data);
      CacheManager.invalidateLeads();

      try {
        const rawData = res.data?.data !== undefined ? res.data.data : res.data;
        let newLeadId: string | null = null;

        if (
          typeof rawData === 'number' ||
          (typeof rawData === 'string' && rawData.trim() !== '')
        ) {
          newLeadId = String(rawData);
        } else if (typeof rawData === 'object' && rawData !== null) {
          const rawId = rawData.id ?? rawData.Id ?? rawData.leadId ?? rawData.LeadId;
          if (rawId != null) newLeadId = String(rawId);
        }

        if (!newLeadId && res.data) {
          const topId =
            res.data.id ?? res.data.Id ?? res.data.leadId ?? res.data.LeadId;
          if (topId != null) newLeadId = String(topId);
        }

        if (!newLeadId && payload.studentMobile) {
          try {
            const foundLead = await searchLeadByPhone(payload.studentMobile);
            const foundId =
              foundLead?.id ??
              foundLead?.Id ??
              foundLead?.leadId ??
              foundLead?.LeadId;
            if (foundId != null) newLeadId = String(foundId);
          } catch {
            // ignore
          }
        }

        if (newLeadId) {
          associateCallsWithLead(payload.studentMobile, newLeadId);
          associateCallsWithLead(payload.parentMobile, newLeadId);
        }
      } catch (assocErr) {
        console.warn(
          '[leadApi.createLead] Failed to associate pending calls:',
          assocErr,
        );
      }

      return res;
    })
    .catch((err) => {
      console.error('[leadApi.createLead] FAILED:', {
        name: err?.name,
        message: err?.message,
        code: err?.code,
        url: err?.config?.url,
        hasResponse: !!err?.response,
        status: err?.response?.status,
        responseData: err?.response?.data,
        bodyBytes: estimateBytes(body),
      });
      throw err;
    });
};

/* =========================================================
   UPDATE LEAD  (FIXED)
=========================================================
   Prior failure mode: AxiosError: Network Error (no `error.response`).
   Root cause candidates fixed here:
     1. API_ENDPOINTS.LEADS.UPDATE resolving to undefined / wrong host
     2. body containing NaN / undefined / non-serializable values
     3. body containing large echoed `leadDocuments` (server-returned blobs)
     4. stray `Content-Type: multipart/form-data` from another call bleeding in
========================================================= */

export const updateLead = (
  leadId: string | number,
  payload: UpdateLeadPayload,
) => {
  // FIX 1: guard against unresolved endpoint config
  const base = API_ENDPOINTS.LEADS.UPDATE;
  if (!base || typeof base !== 'string' || base.trim() === '') {
    const msg =
      '[leadApi.updateLead] API_ENDPOINTS.LEADS.UPDATE is not configured ' +
      '(resolved to: ' + String(base) + '). Check config/endpoints.ts.';
    console.error(msg);
    throw new Error(msg);
  }
  const url = `${base}/${leadId}`;

  // FIX 2: strip server-echoed documents — only send new uploads
  const newDocuments = Array.isArray(payload.leadDocuments)
    ? payload.leadDocuments.filter((doc: any) => !doc?.documentId)
    : [];

  // FIX 3: sanitize body + normalized preferences
  const body = sanitizeJsonBody({
    ...payload,
    preferences: Array.isArray(payload.preferences)
      ? payload.preferences.map((p) => {
          const categoryIds = Array.isArray(p.admissionCategoryIds)
            ? p.admissionCategoryIds.map(Number).filter((id) => Number.isFinite(id) && id > 0)
            : p.admissionCategoryId
              ? [Number(p.admissionCategoryId)].filter((id) => Number.isFinite(id) && id > 0)
              : [];
          return {
            preferenceId: p.preferenceId ?? null,
            programId: p.programId ?? p.programIds?.[0] ?? null,
            courseIds: p.courseIds?.length
              ? p.courseIds
              : p.courseId
                ? [p.courseId]
                : [],
            shiftId: p.shiftId || null,
            admissionTypeId: p.admissionTypeId || null,
            admissionCategoryId: categoryIds[0] || p.admissionCategoryId || null,
            admissionCategoryIds: categoryIds,
            escalationCallId: p.escalationCallId || null,
          };
        })
      : [],
    leadDocuments: newDocuments,
  });

  // FIX 4: diagnostics before the request
  console.log(
    '[leadApi.updateLead] PUT', url,
    'bytes:', estimateBytes(body),
    'newDocs:', newDocuments.length,
  );

  return axios
    .put(url, body, { headers: getAuthHeaders() })
    .then((res) => {
      console.log('[leadApi.updateLead] SUCCESS:', res.status);
      CacheManager.invalidateLead(leadId);
      associateCallsWithLead(payload.leadBasic?.studentMobile, leadId);
      associateCallsWithLead(payload.leadBasic?.parentMobile, leadId);
      return res;
    })
    .catch((err: any) => {
      // FIX 5: full diagnostic — code, url, hasResponse, body size
      console.error('[leadApi.updateLead] FAILED:', {
        name: err?.name,
        message: err?.message,
        code: err?.code,
        url: err?.config?.url,
        method: err?.config?.method,
        baseURL: err?.config?.baseURL,
        timeout: err?.config?.timeout,
        hasResponse: !!err?.response,
        status: err?.response?.status,
        statusText: err?.response?.statusText,
        responseData: err?.response?.data,
        bodyBytes: estimateBytes(body),
      });
      throw err;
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
  if (!user) return false;
  if (user.isAdmin === true) return true;
  const roleValues = [
    ...(Array.isArray(user.systemRoles) ? user.systemRoles : []),
    ...(Array.isArray(user.roles) ? user.roles : []),
    ...(Array.isArray(user.userTypes) ? user.userTypes : []),
  ];
  return roleValues.some((value) => {
    const raw =
      typeof value === 'object' && value !== null
        ? value.roleName ?? value.name ?? value.code ?? ''
        : value;
    return /(^|[^a-z])(admin|administrator|superadmin|reporting\s*_?\s*manager|reportingmanager|team\s*lead|teamlead)([^a-z]|$)/i.test(
      String(raw),
    );
  });
};

const buildAssignedLeadsListQuery = (
  params: {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    fromDate?: string;
    toDate?: string;
    courseId?: number;
    programId?: number;
    counsellorId?: number;
  },
  defaultPageSize: number,
): Record<string, any> => {
  const loginId = store.getState().auth.user?.loginId;
  const query: Record<string, any> = {
    PageNumber: params.pageNumber ?? 1,
    PageSize: params.pageSize ?? defaultPageSize,
  };

  if (loginId !== undefined && loginId !== null) {
    query.UserId = loginId;
  }
  if (isCurrentUserAdmin()) {
    query.IsAdmin = true;
  }
  if (params.status && params.status !== 'All') {
    query.Status = params.status;
  }
  if (params.search?.trim()) {
    query.Search = params.search.trim();
  }
  if (params.sortBy) {
    query.SortBy = params.sortBy;
    if (params.sortOrder) {
      query.SortOrder = params.sortOrder;
      query.SortDirection = params.sortOrder;
    }
  }
  if (params.fromDate) query.FromCreationDate = params.fromDate;
  if (params.toDate) query.ToCreationDate = params.toDate;
  if (params.programId != null) {
    query.PreferredCourseId = params.programId;
    query.PreferredCourseIds = [params.programId];
  }
  if (params.courseId != null) {
    query.ProgramId = params.courseId;
    query.ProgramIds = [params.courseId];
  }
  if (params.counsellorId != null) {
    query.AssignedTo = params.counsellorId;
  }

  return query;
};

export const getAssignedLeads = (params: GetLeadsParams) => {
  const { signal, ...restParams } = params;
  return axios.get(API_ENDPOINTS.LEADS.GET_ASSIGNED, {
    params: buildAssignedLeadsListQuery(restParams, 50),
    headers: getAuthHeaders(),
    signal,
    paramsSerializer: { indexes: null },
  });
};

export const getAssignedLeadsCount = (params: GetLeadsParams = {}) => {
  const loginId = store.getState().auth.user?.loginId;
  if (!loginId) throw new Error('Missing loginId');
  const { signal, ...restParams } = params;
  return axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`, {
    params: buildAssignedLeadsListQuery(restParams, 100),
    headers: getAuthHeaders(),
    signal,
    paramsSerializer: { indexes: null },
  });
};

/* =========================================================
   LEAD STATUS COUNTS — COUNSELLOR-SCOPED
========================================================= */

export const getLeadStatusCounts = async (
  params: GetLeadsParams = {},
  options?: { forceRefresh?: boolean },
) => {
  const user = store.getState().auth.user;
  const loginId = user?.loginId;
  const isAdmin = isCurrentUserManagerOrAdmin();

  if (loginId === undefined || loginId === null) {
    throw new Error(
      'Cannot fetch lead status counts because the authenticated user login ID is unavailable.',
    );
  }

  const scopedParams: Record<string, any> = {
    PageNumber: params.pageNumber ?? 1,
    PageSize: params.pageSize ?? 100,
    UserId: loginId,
    ...(!isAdmin ? { AssignedTo: loginId } : {}),
    ...(isAdmin ? { IsAdmin: true } : { AssignmentStatus: 'Assigned' }),
    ...(params.search?.trim() ? { Search: params.search.trim() } : {}),
    ...(params.status && params.status !== 'All' ? { Status: params.status } : {}),
  };

  const cacheKey = CACHE_KEYS.statusCounts(scopedParams as any);

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Cached)',
        headers: {},
        config: {} as any,
      };
    }
  }

  try {
    const response = await axios.get(
      `${ENV.LEAD_API_URL}/Leads/GetLeadStatusCounts/status-counts`,
      {
        params: scopedParams,
        headers: getAuthHeaders(),
      },
    );

    if (response?.data) {
      CacheManager.set(cacheKey, response.data, CACHE_TTL.STATUS_COUNTS);
    }

    return response;
  } catch (error) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Stale Cache)',
        headers: {},
        config: {} as any,
      };
    }
    throw error;
  }
};

export const getLeadById = async (
  leadId: string,
  options?: { forceRefresh?: boolean },
) => {
  const cacheKey = CACHE_KEYS.leadDetail(leadId);

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Cached)',
        headers: {},
        config: {} as any,
      };
    }
  }

  try {
    const response = await axios.get(
      `${API_ENDPOINTS.LEADS.GET_BY_ID}/${leadId}`,
      { headers: getAuthHeaders() },
    );

    if (response?.data) {
      CacheManager.set(cacheKey, response.data, CACHE_TTL.LEAD_DETAIL);
    }

    return response;
  } catch (error) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Stale Cache)',
        headers: {},
        config: {} as any,
      };
    }
    throw error;
  }
};

export interface GetTimelineParams {
  leadId: string;
  startDate?: string;
  endDate?: string;
  activityTypes?: string;
}

export type GetLeadTimelineParams = GetTimelineParams;

export const getLeadTimeline = async (
  { leadId, startDate, endDate, activityTypes }: GetTimelineParams,
  options?: { forceRefresh?: boolean },
) => {
  const cacheKey = CACHE_KEYS.leadTimeline(leadId, {
    startDate,
    endDate,
    activityTypes,
  });

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Cached)',
        headers: {},
        config: {} as any,
      };
    }
  }

  try {
    const response = await axios.get(
      `${API_ENDPOINTS.LEADS.GET_TIMELINE}/${leadId}`,
      {
        params: { startDate, endDate, activityTypes },
        headers: getAuthHeaders(),
      },
    );

    if (response?.data) {
      CacheManager.set(cacheKey, response.data, CACHE_TTL.LEAD_TIMELINE);
    }

    return response;
  } catch (error) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Stale Cache)',
        headers: {},
        config: {} as any,
      };
    }
    throw error;
  }
};

export interface LeadCommunicationNote {
  id: number;
  leadId: number;
  note: string;
  createdBy: number;
  createdByName?: string | null;
  createdAt: string;
  attachments?: any[];
}

export const getLeadCommunicationNotes = (leadId: string | number) =>
  axios.get<LeadCommunicationNote[]>(
    `${ENV.LEAD_API_URL}/LeadCommunicationNotes`,
    { params: { leadId }, headers: getAuthHeaders() },
  );

export const createLeadCommunicationNote = (payload: {
  leadId: number;
  note: string;
  createdBy?: number;
}) => {
  const form = new FormData();
  form.append('Note', payload.note);
  form.append('note', payload.note);
  form.append('notes', payload.note);

  return axios.post<LeadCommunicationNote>(
    `${ENV.LEAD_API_URL}/LeadCommunicationNotes`,
    form,
    {
      params: { leadId: payload.leadId },
      headers: {
        // NOTE: this is the only call that intentionally overrides Content-Type.
        // All others inherit 'application/json' from getAuthHeaders().
        ...getAuthHeaders(),
        'Content-Type': 'multipart/form-data',
      },
    },
  );
};

export interface UpdateLeadStatusRequest {
  leadId: string;
  leadStatusId: number;
  subStatusId: number;
  changedBy: number;
  nextActionAt?: string | null;
  remarks: string;
}

export const updateLeadStatus = (payload: UpdateLeadStatusRequest) =>
  axios
    .put(`${ENV.LEAD_API_URL}/Leads/UpdateLeadStatus`, payload, {
      headers: getAuthHeaders(),
    })
    .then((res) => {
      CacheManager.invalidateLead(payload.leadId);
      return res;
    });

export interface MatchingCounsellor {
  loginId: number;
  personId: number;
  name: string;
  isMatching: boolean;
  capacity: number | null;
  assignedLeads: number;
  activeLeads: number;
  pendingLeads: number;
  utilization: number;
  capacityStatus: string;
}

export const getMatchingCounsellors = async (
  leadId: string | number,
): Promise<MatchingCounsellor[]> => {
  const response = await axios.post<any>(
    `${ENV.LEAD_API_URL}/Counselor/matching-counsellors`,
    { leadIds: [String(leadId)] },
    { headers: getAuthHeaders() },
  );

  const raw = response.data;
  const list = Array.isArray(raw) ? raw : raw?.data;

  return Array.isArray(list) ? list : [];
};

export interface ReferLeadRequest {
  leadId: string;
  leadOwnerId: number;
  previousLeadOwnerId: number;
  comment: string;
}

export const referLead = (payload: ReferLeadRequest) =>
  axios
    .post(`${ENV.LEAD_API_URL}/Leads/ReferLead`, payload, {
      headers: getAuthHeaders(),
    })
    .then((res) => {
      CacheManager.invalidateLead(payload.leadId);
      CacheManager.invalidateTimeline(payload.leadId);
      return res;
    });

export interface OwnershipHistory {
  currentOwner: {
    id?: number;
    name?: string;
    from?: string;
    [key: string]: any;
  } | null;
  previousOwners: Array<{ [key: string]: any }>;
}

export const getOwnershipHistory = async (
  leadId: string | number,
): Promise<OwnershipHistory> => {
  const response = await axios.get<any>(
    `${ENV.LEAD_API_URL}/Leads/GetOwnershipHistory/${leadId}/ownership-history`,
    { headers: getAuthHeaders() },
  );

  const raw = response.data?.data ?? response.data ?? {};

  return {
    currentOwner: raw?.currentOwner ?? null,
    previousOwners: Array.isArray(raw?.previousOwners) ? raw.previousOwners : [],
  };
};

export type LeadFilterParams = Record<string, any> & {
  signal?: AbortSignal;
};

const toNumericIdList = (single: unknown, multi: unknown): number[] => {
  const list = Array.isArray(multi)
    ? multi.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  if (list.length > 0) return list;
  const n = Number(single);
  return single != null && single !== '' && Number.isFinite(n) && n > 0 ? [n] : [];
};

const buildAssignedLeadFilterQuery = (
  params: Record<string, any>,
): Record<string, any> => {
  const loginId = store.getState().auth.user?.loginId;

  if (loginId === undefined || loginId === null) {
    throw new Error(
      'Cannot apply lead filters because the authenticated user login ID is unavailable.',
    );
  }

  // Match web buildAssignedLeadsQueryParams: always send UserId, send IsAdmin=true for
  // Admin/ReportingManager, and only filter by AssignedTo when explicitly chosen.
  const query: Record<string, any> = {
    ...params,
    UserId: loginId,
    ...(isCurrentUserAdmin() ? { IsAdmin: true } : {}),
  };

  if (params.LeadOwnerId != null) {
    query.AssignedTo = params.LeadOwnerId;
  }
  delete query.LeadOwnerId;

  // Backend LeadAssignedFilterDto keeps the legacy swapped key names:
  // PreferredCourse* holds Program IDs, Program* holds Course IDs.
  const preferredCourseIds = toNumericIdList(params.PreferredCourseId, params.PreferredCourseIds);
  if (preferredCourseIds.length > 0) {
    query.PreferredCourseIds = preferredCourseIds;
    query.PreferredCourseId = preferredCourseIds[0];
    query.PreferredCourseOperator = params.PreferredCourseOperator ?? 'Equal To';
  }

  const programIds = toNumericIdList(params.ProgramId, params.ProgramIds);
  if (programIds.length > 0) {
    query.ProgramIds = programIds;
    query.ProgramId = programIds[0];
    query.ProgramOperator = params.ProgramOperator ?? 'Equal To';
  }

  const sourceIds = toNumericIdList(params.SourceId, params.SourceIds);
  if (sourceIds.length > 0) {
    query.SourceIds = sourceIds;
    query.SourceId = sourceIds[0];
  }

  const statusIds = toNumericIdList(params.StatusId, params.StatusIds);
  if (statusIds.length > 0) {
    query.StatusIds = statusIds;
    query.StatusId = statusIds[0];
  }

  const subStatusIds = toNumericIdList(params.SubStatusId, params.SubStatusIds);
  if (subStatusIds.length > 0) {
    query.SubStatusIds = subStatusIds;
    query.SubStatusId = subStatusIds[0];
  }

  const channelIds = toNumericIdList(params.ChannelId, params.ChannelIds);
  if (channelIds.length > 0) {
    query.ChannelIds = channelIds;
    query.ChannelId = channelIds[0];
  }

  const uniqueSourceIds = toNumericIdList(params.UniqueSourceId, params.UniqueSourceIds);
  if (uniqueSourceIds.length > 0) {
    query.UniqueSourceIds = uniqueSourceIds;
    query.UniqueSourceId = uniqueSourceIds[0];
  }

  if (Array.isArray(params.CommunicationTypeIds) && params.CommunicationTypeIds.length > 0 && !params.CommunicationTypes) {
    query.CommunicationTypes = params.CommunicationTypeIds;
  }
  delete query.CommunicationTypeIds;

  Object.keys(query).forEach((key) => {
    if (
      query[key] === undefined ||
      query[key] === null ||
      query[key] === '' ||
      (Array.isArray(query[key]) && query[key].length === 0)
    ) {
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
  const { signal, ...restParams } = params;
  return axios.get(API_ENDPOINTS.LEADS.SEARCH, {
    params: buildAssignedLeadsListQuery(restParams, 50),
    headers: getAuthHeaders(),
    signal,
    paramsSerializer: { indexes: null },
  });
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

    if (!Array.isArray(leads) || leads.length === 0) {
      try {
        const filterRes = await axios.get(
          `${ENV.LEAD_API_URL}/Leads/GetLeads/filter`,
          {
            params: { Search: searchNumber, PageNumber: 1, PageSize: 10 },
            headers: getAuthHeaders(),
          },
        );
        const filterLeads =
          filterRes.data?.data?.data ??
          filterRes.data?.data?.items ??
          filterRes.data?.data ??
          filterRes.data?.items ??
          [];
        if (Array.isArray(filterLeads) && filterLeads.length > 0) {
          leads.push(...filterLeads);
        }
      } catch {
        // ignore
      }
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

/* =========================================================
   FULL-TABLE SEARCH (name / phone / anything)
   Mirrors the /Leads/GetLeads/filter fallback that
   searchLeadByPhone already uses, but as a reusable helper
   so name searches can span the entire lead pool too.
========================================================= */

export const searchLeadsFull = async (
  query: string,
  pageSize: number = 20,
): Promise<any[]> => {
  const clean = query.trim();
  if (!clean) return [];

  try {
    const res = await axios.get(`${ENV.LEAD_API_URL}/Leads/GetLeads/filter`, {
      params: { Search: clean, PageNumber: 1, PageSize: pageSize },
      headers: getAuthHeaders(),
    });

    const list =
      res.data?.data?.data ??
      res.data?.data?.items ??
      res.data?.data ??
      res.data?.items ??
      [];

    return Array.isArray(list) ? list : [];
  } catch {
    return [];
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

export interface LeadCommunicationNote {
  id: number;
  leadId: number;
  note: string;
  createdBy: number;
  createdByName?: string | null;
  createdAt: string;
  attachments?: any[];
}

export const getLeadCommunicationNotes = (leadId: string | number) =>
  axios.get<LeadCommunicationNote[]>(
    `${ENV.LEAD_API_URL}/LeadCommunicationNotes`,
    { params: { leadId }, headers: getAuthHeaders() },
  );

export const createLeadCommunicationNote = (payload: {
  leadId: number;
  note: string;
  createdBy?: number;
}) => {
  const form = new FormData();
  form.append('Note', payload.note);
  form.append('note', payload.note);
  form.append('notes', payload.note);

  return axios.post<LeadCommunicationNote>(
    `${ENV.LEAD_API_URL}/LeadCommunicationNotes`,
    form,
    {
      params: { leadId: payload.leadId },
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'multipart/form-data',
      },
    },
  );
};

/* =========================================================
   CAMPAIGNS / OPTION FORM / DUPLICATE CHECK / WELCOME
========================================================= */

export interface LinkableCampaignOption {
  id: number;
  name: string;
  campaignCode?: string;
}

export const getLinkableCampaigns = async (): Promise<LinkableCampaignOption[]> => {
  try {
    const response = await axios.get<any>(`${ENV.LEAD_API_URL}/Campaigns/linkable`, {
      headers: getAuthHeaders(),
    });
    const list = response.data?.data ?? response.data;
    return Array.isArray(list) ? list : [];
  } catch (error) {
    console.warn('[leadApi.getLinkableCampaigns] failed:', error);
    return [];
  }
};

export const isOptionFormDocument = (doc: any): boolean => {
  if (!doc) return false;
  return (
    doc.documentPurpose === 'OptionForm' ||
    Number(doc.documentTypeId) === 17 ||
    String(doc.documentTypeId) === '17' ||
    /option\s*form/i.test(doc.documentTypeName || '') ||
    /option\s*form/i.test(doc.originalFileName || '') ||
    /option\s*form/i.test(doc.fileName || '') ||
    /option\s*form/i.test(doc.name || '')
  );
};

export const getOptionFormDocument = (docs: any[] = []): any | null => {
  if (!Array.isArray(docs)) return null;
  return docs.find(isOptionFormDocument) || null;
};

export const uploadOptionFormFile = async (
  file: { uri: string; name: string; mimeType?: string; size?: number | null },
  leadId?: string | number | null,
): Promise<LeadDocumentPayload[]> => {
  const buildFormData = (includeLeadId: boolean) => {
    const fd = new FormData();
    const filePart: any = {
      uri: file.uri,
      name: file.name || 'option_form',
      type: file.mimeType || 'application/octet-stream',
    };
    fd.append('File', filePart);
    fd.append('file', filePart);
    fd.append('DocumentPurpose', 'OptionForm');
    fd.append('documentPurpose', 'OptionForm');
    if (includeLeadId && leadId) {
      fd.append('LeadId', String(leadId));
      fd.append('leadId', String(leadId));
    }
    return fd;
  };

  const token = store.getState().auth.accessToken;
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'multipart/form-data',
  };

  const normalizeUploadResult = (raw: any): LeadDocumentPayload[] => {
    const data = raw?.data ?? raw;
    const arr = Array.isArray(data) ? data : data && typeof data === 'object' ? [data] : [];
    return arr.map((doc: any) => ({
      documentId: doc.documentId ?? null,
      documentTypeId: doc.documentTypeId ? Number(doc.documentTypeId) : null,
      documentPurpose: doc.documentPurpose || 'OptionForm',
      originalFileName: doc.originalFileName || file.name,
      storedFileName: doc.storedFileName || '',
      fileUrl: doc.fileUrl || '',
      contentType: doc.contentType || file.mimeType || 'application/pdf',
      fileSize: doc.fileSize ?? file.size ?? null,
      uploadedAt: doc.uploadedAt || new Date().toISOString(),
    }));
  };

  try {
    const res = await axios.post(`${ENV.LEAD_API_URL}/LeadDocuments/pre-upload`, buildFormData(false), { headers });
    return normalizeUploadResult(res.data);
  } catch (err) {
    if (leadId) {
      const directRes = await axios.post(`${ENV.LEAD_API_URL}/LeadDocuments/upload`, buildFormData(true), { headers });
      return normalizeUploadResult(directRes.data);
    }
    throw err;
  }
};

export const deleteLeadDocument = async (documentId: string | number): Promise<boolean> => {
  if (!documentId) return false;
  try {
    await axios.delete(`${ENV.LEAD_API_URL}/LeadDocuments/deleteuploadeddocument/${documentId}`, {
      headers: getAuthHeaders(),
    });
    return true;
  } catch (error) {
    console.warn(`[leadApi.deleteLeadDocument] Failed to delete document ${documentId}:`, error);
    return false;
  }
};

export const checkDuplicateLead = async ({
  mobile,
  email,
}: {
  mobile?: string;
  email?: string;
}): Promise<{ isDuplicate: boolean; duplicateLeadId?: string | number; message: string } | null> => {
  const cleanMobile = (mobile || '').trim();
  const cleanEmail = (email || '').trim();
  const term = cleanMobile.length >= 5 ? cleanMobile : cleanEmail.length >= 5 ? cleanEmail : '';
  if (!term) return null;

  try {
    const response = await getAssignedLeads({
      search: term,
      pageNumber: 1,
      pageSize: 1,
    });
    const payload = response?.data?.data ?? response?.data;
    const list = payload?.data ?? payload?.items ?? (Array.isArray(payload) ? payload : []);
    if (Array.isArray(list) && list.length > 0) {
      const match = list[0];
      return {
        isDuplicate: true,
        duplicateLeadId: match.id ?? match.leadId ?? match.leadCode,
        message: `A lead with similar contact info already exists (${match.studentName || match.name || match.email || match.mobile || ''})`,
      };
    }
    return null;
  } catch {
    return null;
  }
};

export const sendWelcomeEmail = async (payload: {
  leadId?: string | number;
  email: string;
  studentName: string;
  courseName?: string;
}) => {
  const response = await axios.post(
    `${ENV.LEAD_API_URL}/Communication/send-welcome-email`,
    payload,
    { headers: getAuthHeaders() },
  );
  return response.data;
};

export const sendWelcomeSms = async (payload: {
  leadId?: string | number;
  mobile: string;
  studentName: string;
  courseName?: string;
}) => {
  const response = await axios.post(
    `${ENV.LEAD_API_URL}/Communication/send-welcome-sms`,
    payload,
    { headers: getAuthHeaders() },
  );
  return response.data;
};