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

export const getAssignedLeads = (
  params: GetLeadsParams,
) => {
  const token = store.getState().auth.accessToken;

  return axios.get(
    API_ENDPOINTS.LEADS.GET_ASSIGNED,
    {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
};

/**
 * Fetch total number of leads assigned to the logged-in user.
 * This is separate from the paginated lead-list API.
 */
export const getAssignedLeadsCount = (
  params: GetLeadsParams = {},
) => {
  const token = store.getState().auth.accessToken;

  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadsAssignedToUserCount/count`,
    {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
};

/**
 * Fetch lead counts grouped by status.
 * This is used by the Lead status tabs/cards.
 */
export const getLeadStatusCounts = (
  params: GetLeadsParams = {},
) => {
  const token = store.getState().auth.accessToken;

  return axios.get(
    `${ENV.LEAD_API_URL}/Leads/GetLeadStatusCounts/status-counts`,
    {
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
};

export const getLeadById = (leadId: string) => {
  const token = store.getState().auth.accessToken;

  return axios.get(
    `${API_ENDPOINTS.LEADS.GET_BY_ID}/${leadId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
  const token = store.getState().auth.accessToken;

  return axios.get(
    `${API_ENDPOINTS.LEADS.GET_TIMELINE}/${leadId}`,
    {
      params: {
        startDate,
        endDate,
        activityTypes,
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
};