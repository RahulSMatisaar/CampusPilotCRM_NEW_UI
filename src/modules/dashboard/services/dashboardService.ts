import axios from 'axios';
import { ENV } from '../../../../config/env';
import { store } from '../../../store';
import { getAssignedLeadsCount, getLeadStatusCounts } from '../../../api/leadApi';
import { getStatusCountByName, getStatusCountsTotal } from '../../leads/utils/statusCounts';
import type { RoleKey } from '../../../roles/types';
import {
  getFollowUps,
  isFollowUpDone,
  isOverdueFollowUp,
  OVERDUE_STATUSES,
} from '../../followup/services/followUpApi';
import type { FollowUp, FollowUpPage } from '../../followup/types/followUp.types';

export type DashboardRole = RoleKey | 'super-admin';

export interface DashboardData {
  myLeads: number;
  dueToday: number;
  overdue: number;
  newLeads: number;
  hotLeads: number;
  overdueFollowUps: FollowUp[];
  todayFollowUps: FollowUp[];
  /** Manager / Admin / Super Admin tiles. */
  admitted?: number;
  /** null = could not be loaded (the tile shows a dash). */
  unassigned?: number | null;
  /** Super Admin spend & CPL tiles (when supplied by kpi-summary). */
  spend?: number | null;
  costPerLead?: number | null;
}

const unwrap = (response: any) => response?.data?.data ?? response?.data ?? response;

const readCount = (value: any): number => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  const data = unwrap(value);
  if (typeof data === 'number') return data;
  if (typeof data === 'string' && Number.isFinite(Number(data))) return Number(data);
  for (const key of ['totalRecords', 'totalCount', 'count', 'total', 'assignedCount']) {
    if (data?.[key] !== undefined && Number.isFinite(Number(data[key]))) return Number(data[key]);
  }
  if (data?.data && data.data !== data) return readCount(data.data);
  return 0;
};

const dateKey = (value?: string | null) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};

export const isScheduledToday = (item: FollowUp, today = new Date()) => {
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return dateKey(item.scheduledDate) === key;
};

// Prefers the server-side meta.statusCounts (accurate even if there are more rows than the
// page size); falls back to counting the returned rows when meta is missing.
export const getOverdueCount = (page: FollowUpPage): number => {
  const statusCounts = page.meta?.statusCounts;
  if (Array.isArray(statusCounts) && statusCounts.length > 0) {
    return statusCounts
      .filter(entry => OVERDUE_STATUSES.includes(String(entry.status ?? '').trim().toLowerCase()))
      .reduce((sum, entry) => sum + (Number(entry.count) || 0), 0);
  }
  return page.data.filter(isOverdueFollowUp).length;
};

const pad2 = (value: number) => String(value).padStart(2, '0');

async function getKpiSummary(): Promise<{
  unassignedLeads: number | null;
  spend: number | null;
  costPerLead: number | null;
}> {
  const now = new Date();
  const pipelineId = (store.getState().auth.user as any)?.defaultPipelineId;
  const response = await axios.get(`${ENV.LEAD_API_URL}/Dashboard/kpi-summary`, {
    params: {
      ...(pipelineId !== undefined && pipelineId !== null ? { PipelineId: pipelineId } : {}),
      FromCreationDate: `${now.getFullYear()}-01-01`,
      ToCreationDate: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`,
    },
    headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
  });
  const payload = unwrap(response);
  const unassigned = Number(payload?.unassignedLeads);
  const spend = Number(payload?.totalSpend ?? payload?.spend);
  const cpl = Number(payload?.costPerLead ?? payload?.cpl);
  return {
    unassignedLeads: Number.isFinite(unassigned) ? unassigned : null,
    spend: Number.isFinite(spend) ? spend : null,
    costPerLead: Number.isFinite(cpl) ? cpl : null,
  };
}

export async function getDashboardData(role: DashboardRole = 'counselor'): Promise<DashboardData> {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
  const needsSummary = role === 'admin' || role === 'super-admin';

  const [leadCountResult, statusResult, followUpsResult, kpiSummaryResult] = await Promise.allSettled([
    getAssignedLeadsCount({ pageNumber: 1, pageSize: 1 }),
    getLeadStatusCounts({}, { forceRefresh: true }),
    getFollowUps(1, 100),
    needsSummary
      ? getKpiSummary()
      : Promise.resolve({ unassignedLeads: null, spend: null, costPerLead: null }),
  ]);

  let myLeads = 0;
  if (leadCountResult.status === 'fulfilled') myLeads = readCount(leadCountResult.value);

  let newLeads = 0;
  let hotLeads = 0;
  let admitted = 0;
  if (statusResult.status === 'fulfilled') {
    const raw = unwrap(statusResult.value);
    const counts = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.data)
        ? raw.data
        : Array.isArray(raw?.items)
          ? raw.items
          : [];
    // Same number as the Leads tabs and the Profile tiles: the status-counts "All" row.
    const statusTotal = getStatusCountsTotal(counts);
    if (statusTotal > 0) myLeads = statusTotal;

    newLeads = getStatusCountByName(counts, 'New');
    hotLeads = getStatusCountByName(counts, 'Hot Leads');
    admitted = getStatusCountByName(counts, 'Admitted Leads');
  }

  let todayFollowUps: FollowUp[] = [];
  let overdueFollowUps: FollowUp[] = [];
  let overdue = 0;
  if (followUpsResult.status === 'fulfilled') {
    const rows = followUpsResult.value.data;
    overdue = getOverdueCount(followUpsResult.value);
    // Oldest overdue first.
    overdueFollowUps = rows
      .filter(isOverdueFollowUp)
      .sort((a, b) =>
        `${dateKey(a.scheduledDate)} ${a.scheduledTime ?? ''}`.localeCompare(
          `${dateKey(b.scheduledDate)} ${b.scheduledTime ?? ''}`,
        ),
      );
    // Today's list excludes overdue ones, so nothing appears twice on the dashboard.
    todayFollowUps = rows
      .filter(item => dateKey(item.scheduledDate) === todayKey && !isOverdueFollowUp(item))
      .sort((a, b) => `${a.scheduledTime ?? ''}`.localeCompare(`${b.scheduledTime ?? ''}`));
  }

  const summary =
    kpiSummaryResult.status === 'fulfilled'
      ? kpiSummaryResult.value
      : { unassignedLeads: null, spend: null, costPerLead: null };

  return {
    myLeads,
    dueToday: todayFollowUps.filter(item => !isFollowUpDone(item)).length,
    overdue,
    newLeads,
    hotLeads,
    overdueFollowUps,
    todayFollowUps,
    admitted,
    unassigned: summary.unassignedLeads,
    spend: summary.spend,
    costPerLead: summary.costPerLead,
  };
}
