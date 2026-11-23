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
  'Users',
  'Caste',
  'State',
  'Program',
  'Shift',
  'Channel',
  'LeadStatus',
  'EnquiryFor',
  'Expertise',
  'EscalationCall',
  'DiplomaStream',
  'EntranceExam',
  'Source',
  'CommunicationType',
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
  escalationCallId: number | null;
  admissionCategoryIds?: number[];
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
   CALL ASSOCIATION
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
      // FIX: full diagnostic shape for create too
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
        code: err?.code, // ERR_NETWORK / ECONNABORTED / ETIMEDOUT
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
  const roleValues = [
    ...(Array.isArray(user?.roles) ? user.roles : []),
    ...(Array.isArray(user?.roleNames) ? user.roleNames : []),
    ...(Array.isArray(user?.systemRoles) ? user.systemRoles : []),
    ...(Array.isArray(user?.userTypes) ? user.userTypes : []),
    ...getTokenRoles(store.getState().auth.accessToken),
  ];
  return roleValues.some((value) =>
    /(^|[^a-z])(admin|administrator|superadmin)([^a-z]|$)/i.test(String(value)),
  );
};

export const isCurrentUserManagerOrAdmin = (): boolean => {
  if (isCurrentUserAdmin()) return true;
  const auth = store.getState().auth;
  return resolveUserRole(auth.user, getTokenRoles(auth.accessToken)) !== 'counselor';
};

export const getAssignedLeads = (params: GetLeadsParams) => {
  const { signal, ...restParams } = params;
  return axios.get(API_ENDPOINTS.LEADS.GET_ASSIGNED, {
    params: restParams,
    headers: getAuthHeaders(),
    signal,
  });
};

export const getAssignedLeadsCount = (params: GetLeadsParams = {}) => {
  const user = store.getState().auth.user;
  const loginId = user?.loginId;
  const isAdmin = isCurrentUserManagerOrAdmin();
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
        ...(params.search?.trim() ? { Search: params.search.trim() } : {}),
        ...(params.status && params.status !== 'All'
          ? { Status: params.status }
          : {}),
      },
      headers: getAuthHeaders(),
    },
  );
};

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

  return axios.get(url, {
    params: cleanParams,
    headers: getAuthHeaders(),
    signal: params.signal,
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

const buildAssignedLeadFilterQuery = (
  params: Record<string, any>,
): Record<string, any> => {
  const loginId = store.getState().auth.user?.loginId;

  if (loginId === undefined || loginId === null) {
    throw new Error(
      'Cannot apply lead filters because the authenticated user login ID is unavailable.',
    );
  }

  const query: Record<string, any> = {
    ...params,
    UserId: loginId,
    ...(!isCurrentUserManagerOrAdmin() && params.LeadOwnerId == null
      ? { AssignedTo: loginId }
      : {}),
    ...(isCurrentUserManagerOrAdmin()
      ? { IsAdmin: true }
      : { AssignmentStatus: 'Assigned' }),
  };

  if (params.LeadOwnerId != null) {
    query.AssignedTo = params.LeadOwnerId;
  }
  delete query.LeadOwnerId;

  if (params.PreferredCourseId != null) {
    query.PreferredCourseIds = [params.PreferredCourseId];
    query.PreferredCourseOperator = params.PreferredCourseOperator ?? 'Equal To';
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

export interface SavedLeadFilter {
  pageNumber?: number;
  pageSize?: number;
  status?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
  date?: string | null;
  statusId?: number | null;
  statusIds?: number[];
  isTouched?: boolean | null;
  untouchFilterId?: number | null;
  counselorIds?: number[];
  assignedTo?: number | null;
  subStatusId?: number | null;
  subStatusIds?: number[];
  channelId?: number | null;
  channelIds?: number[];
  preferredCourseId?: number | null;
  preferredCourseIds?: number[];
  preferredCourseOperator?: string;
  programId?: number | null;
  programIds?: number[];
  shiftId?: number | null;
  ShiftId?: number | null;
  programOperator?: string;
  escalationCallId?: number | null;
  escalationCallIds?: number[] | null;
  uniqueSourceId?: number | null;
  uniqueSourceIds?: number[];
  sourceIds?: number[];
  selectIds?: number[] | null;
  campaignName?: string;
  campaignNameOperator?: string;
  isPrimaryEmailPresent?: boolean | null;
  isPrimaryMobilePresent?: boolean | null;
  isParentMobilePresent?: boolean | null;
  isAlternateEmailPresent?: boolean | null;
  isAlternateMobilePresent?: boolean | null;
  isFatherEmailPresent?: boolean | null;
  isMotherEmailPresent?: boolean | null;
  isMotherMobilePresent?: boolean | null;
  selectResponses?: number[] | null;
  communicationTypes?: number[];
  verificationStatus?: number | null;
  verificationDoneVia?: number | null;
  fromNumber?: number | null;
  toNumber?: number | null;
  reEnquiredFrom?: number | null;
  reEnquiredTo?: number | null;
  leadAgeFrom?: number | null;
  leadAgeTo?: number | null;
  leadScoreFrom?: number | null;
  leadScoreTo?: number | null;
  selectedDateFilter?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  fromCreationDate?: string | null;
  toCreationDate?: string | null;
  fromModificationDate?: string | null;
  toModificationDate?: string | null;
  fromReferredToUpdateDate?: string | null;
  toReferredToUpdateDate?: string | null;
  fromAutomatedUpdateDate?: string | null;
  toAutomatedUpdateDate?: string | null;
  fromNextActionDate?: string | null;
  toNextActionDate?: string | null;
  reEnquiredFromDate?: string | null;
  reEnquiredToDate?: string | null;
  isDashboard?: boolean;
  assignmentStatus?: string | null;
}

export interface CreateSavedFilterRequest {
  filterName: string;
  visibleUserIds: number[];
  filter: SavedLeadFilter;
}

export interface SavedFilterListItem {
  id: string;
  filterName: string;
  visibleUsers: string[];
  createdBy: string;
  createdById: string;
  createdAt: string;
}

export interface SavedFilterDetails {
  id: string;
  filterName: string;
  visibleUserIds: number[];
  filter: SavedLeadFilter;
}

export interface SavedFilterResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: string[] | null;
}

export const createSavedFilter = (payload: CreateSavedFilterRequest) =>
  axios
    .post<SavedFilterResponse<{ id: string }>>(
      `${ENV.LEAD_API_URL}/Leads/CreateSavedFilter/saved-filters`,
      payload,
      { headers: getAuthHeaders() },
    )
    .then((res) => {
      CacheManager.remove(CACHE_KEYS.savedFilters());
      return res;
    });

const SAVED_FILTERS_LIST_URLS = [
  `${ENV.LEAD_API_URL}/Leads/GetSavedFilters/saved-filters`,
  `${ENV.LEAD_API_URL}/Leads/GetLoadSavedFilters/saved-filters/load`,
];

export const getSavedFilters = async (options?: { forceRefresh?: boolean }) => {
  const cacheKey = CACHE_KEYS.savedFilters();

  if (!options?.forceRefresh) {
    const cached = CacheManager.get<any>(cacheKey);
    if (cached.data && !cached.isStale) {
      return {
        data: cached.data,
        status: 200,
        statusText: 'OK (Cached)',
        headers: {},
        config: {} as any,
      } as any;
    }
  }

  try {
    let response: any;
    let lastError: any;

    for (const url of SAVED_FILTERS_LIST_URLS) {
      try {
        response = await axios.get<SavedFilterResponse<SavedFilterListItem[]>>(
          url,
          { headers: getAuthHeaders() },
        );
        lastError = undefined;
        break;
      } catch (err: any) {
        lastError = err;
        const status = err?.response?.status;
        if (status !== 404 && status !== 405) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError;
    }

    if (response?.data) {
      CacheManager.set(cacheKey, response.data, CACHE_TTL.SAVED_FILTERS);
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
      } as any;
    }
    throw error;
  }
};

export const getSavedFilterById = (id: string) =>
  axios.get<SavedFilterResponse<SavedFilterDetails>>(
    `${ENV.LEAD_API_URL}/Leads/GetSavedFilterById/saved-filters/${id}`,
    { headers: getAuthHeaders() },
  );

export const updateSavedFilter = (
  id: string,
  payload: CreateSavedFilterRequest,
) =>
  axios
    .put<SavedFilterResponse<any>>(
      `${ENV.LEAD_API_URL}/Leads/UpdateSavedFilter/saved-filters/${id}`,
      payload,
      { headers: getAuthHeaders() },
    )
    .then((res) => {
      CacheManager.remove(CACHE_KEYS.savedFilters());
      return res;
    });

export const deleteSavedFilter = (id: string) =>
  axios
    .delete<SavedFilterResponse<any>>(
      `${ENV.LEAD_API_URL}/Leads/DeleteSavedFilter/saved-filters/${id}`,
      { headers: getAuthHeaders() },
    )
    .then((res) => {
      CacheManager.remove(CACHE_KEYS.savedFilters());
      return res;
    });

export interface QuickLeadPayload {
  studentName: string;
  studentMobile: string;
  email: string;
}

export const quickLeadApi = (payload: QuickLeadPayload) =>
  axios
    .post(API_ENDPOINTS.LEADS.QUICK_LEAD, payload, {
      headers: getAuthHeaders(),
    })
    .then((res) => {
      CacheManager.invalidateLeads();
      return res;
    });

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