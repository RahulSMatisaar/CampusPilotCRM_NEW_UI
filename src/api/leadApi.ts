import axios from 'axios';

import { store } from '../store';
import { API_ENDPOINTS } from '../../config/endpoints';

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