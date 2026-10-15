/**
 * Namespaced Cache Keys and TTL Constants
 * Aligned with CampusPilotCRM Caching Architecture
 */

export const CACHE_PREFIXES = {
  METADATA: 'meta_',
  DROPDOWNS: 'meta_dropdowns',
  LOOKUP: 'meta_lookup_',
  SUBSTATUS: 'meta_substatus_',
  STATUS_COUNTS: 'crm_status_counts',
  LEADS_LIST: 'crm_leads_',
  LEAD_DETAIL: 'crm_lead_detail_',
  LEAD_TIMELINE: 'crm_timeline_',
  SAVED_FILTERS: 'crm_saved_filters',
} as const;

export const CACHE_KEYS = {
  /** Dropdowns (Courses, Programs, Shifts, Channels, Genders, etc.) */
  leadDropdowns: () => `${CACHE_PREFIXES.DROPDOWNS}`,

  /** Cascading lookup dropdowns (District, CityByState, Program, etc.) */
  lookupDropdown: (type: string, parentId: string | number) =>
    `${CACHE_PREFIXES.LOOKUP}${type}_${parentId}`,

  /** Sub-status options for a given status master ID */
  subStatuses: (statusId: string | number) =>
    `${CACHE_PREFIXES.SUBSTATUS}${statusId}`,

  /** Lead status counts (e.g., Hot, Warm, Cold) */
  statusCounts: (params?: Record<string, any>) => {
    if (!params || Object.keys(params).length === 0) {
      return `${CACHE_PREFIXES.STATUS_COUNTS}_default`;
    }
    const sorted = Object.keys(params)
      .sort()
      .map(k => `${k}:${params[k]}`)
      .join('_');
    return `${CACHE_PREFIXES.STATUS_COUNTS}_${sorted}`;
  },

  /** Lead list queries by page, status, search term, and filter options */
  leadsList: (page: number, status: string, search: string, filters?: any) => {
    const filterKey =
      filters && Object.keys(filters).length > 0
        ? Object.keys(filters)
            .sort()
            .map(k => `${k}:${filters[k]}`)
            .join('_')
        : 'none';
    return `${CACHE_PREFIXES.LEADS_LIST}p${page}_s_${status}_q_${search}_f_${filterKey}`;
  },

  /** Single lead detail by ID */
  leadDetail: (leadId: string | number) =>
    `${CACHE_PREFIXES.LEAD_DETAIL}${leadId}`,

  /** Activity timeline for a single lead */
  leadTimeline: (leadId: string | number, params?: any) => {
    const paramKey =
      params && Object.keys(params).length > 0
        ? Object.keys(params)
            .sort()
            .map(k => `${k}:${params[k]}`)
            .join('_')
        : 'all';
    return `${CACHE_PREFIXES.LEAD_TIMELINE}${leadId}_${paramKey}`;
  },

  /** Saved filter list */
  savedFilters: () => `${CACHE_PREFIXES.SAVED_FILTERS}`,
};

export const CACHE_TTL = {
  // Tier 1: Static / Configuration Metadata (24 hours - 7 days)
  STATIC_METADATA: 24 * 60 * 60, // 24 hours in seconds
  LOOKUP_METADATA: 24 * 60 * 60, // 24 hours in seconds

  // Tier 2: Semi-Dynamic CRM Lists & Counts (2 - 5 minutes)
  STATUS_COUNTS: 180, // 3 minutes in seconds
  LEADS_LIST: 180, // 3 minutes in seconds
  LEAD_DETAIL: 300, // 5 minutes in seconds
  LEAD_TIMELINE: 180, // 3 minutes in seconds
  SAVED_FILTERS: 300, // 5 minutes in seconds
};
