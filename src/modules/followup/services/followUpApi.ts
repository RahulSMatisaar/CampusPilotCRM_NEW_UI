import axios from 'axios';
import { ENV } from '../../../../config/env';
import { store } from '../../../store';
import { CreateFollowUpPayload, FollowUp, FollowUpPage } from '../types/followUp.types';
import { trackAction } from '../../../monitoring/pulse';

const baseUrl = `${ENV.LEAD_API_URL}/LeadFollowUps`;
const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

const unwrapPage = (response: any): FollowUpPage => {
  const root = response?.data?.data ?? response?.data ?? {};
  const rows = Array.isArray(root) ? root : Array.isArray(root?.data) ? root.data : Array.isArray(root?.items) ? root.items : Array.isArray(root?.data?.data) ? root.data.data : Array.isArray(root?.data?.items) ? root.data.items : [];
  return {
    data: rows,
    pageNumber: Number(root?.pageNumber ?? 1),
    pageSize: Number(root?.pageSize ?? rows.length),
    totalRecords: Number(root?.totalRecords ?? rows.length),
    totalPages: Number(root?.totalPages ?? 1),
    hasNextPage: Boolean(root?.hasNextPage),
    hasPreviousPage: Boolean(root?.hasPreviousPage),
    meta: root?.meta,
  };
};

export async function getFollowUps(pageNumber = 1, pageSize = 100, leadId?: number | string): Promise<FollowUpPage> {
  const response = await axios.get(baseUrl, { ...authConfig(), params: { pageNumber, pageSize, ...(leadId != null ? { leadId } : {}) } });
  return unwrapPage(response);
}

export async function createFollowUp(payload: CreateFollowUpPayload) {
  trackAction('followup.save');
  return axios.post(`${baseUrl}/createfollowup`, payload, authConfig());
}

export async function markFollowUpDone(id: number | string, remark: string) {
  trackAction('followup.mark-done');
  return axios.put(`${baseUrl}/${id}/mark-as-done`, { remark }, authConfig());
}

export async function reopenFollowUp(id: number | string) {
  trackAction('followup.reopen');
  return axios.put(`${baseUrl}/${id}/reopen`, {}, authConfig());
}

// Reschedule — confirmed working against the backend:
//   PUT /LeadFollowUps/bulk/reschedule
//   body: { followUpIds: ["15"], nextActionDate: "2026-10-29T15:30:00", reason: "..." }
export async function rescheduleFollowUp(id: number | string, nextActionDate: string, reason: string) {
  trackAction('followup.reschedule');
  const payload = { followUpIds: [String(id)], nextActionDate, reason };
  return axios.put(`${baseUrl}/bulk/reschedule`, payload, authConfig());
}

export function isFollowUpDone(item: FollowUp) {
  const raw = item as any;
  const status = String(raw.status ?? raw.Status ?? raw.statusName ?? raw.StatusName ?? '').trim().toLowerCase();
  return ['done', 'completed', 'complete', 'marked as done'].includes(status)
    || Number(raw.statusId ?? raw.StatusId) === 1
    || raw.isDone === true
    || raw.IsDone === true
    || raw.isCompleted === true
    || raw.IsCompleted === true;
}

// Statuses the API uses for follow-ups that are past due ("Escalated" = stayed overdue long enough).
// The dashboard Overdue card and the Overdue tab both use this, so their numbers always agree.
// Remove 'escalated' here if it should not count as overdue.
export const OVERDUE_STATUSES = ['overdue', 'escalated'];

export function isOverdueFollowUp(item: FollowUp) {
  return !isFollowUpDone(item) && OVERDUE_STATUSES.includes(String(item.status ?? '').trim().toLowerCase());
}
