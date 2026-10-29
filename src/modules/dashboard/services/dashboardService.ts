import { getAssignedLeadsCount, getLeadStatusCounts } from '../../../api/leadApi';
import { getFollowUps, isFollowUpDone } from '../../followup/services/followUpApi';
import type { FollowUp } from '../../followup/types/followUp.types';

export interface DashboardData {
  myLeads: number;
  dueToday: number;
  overdue: number;
  hotLeads: number;
  todayFollowUps: FollowUp[];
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

export async function getDashboardData(): Promise<DashboardData> {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const [leadCountResult, statusResult, followUpsResult] = await Promise.allSettled([
    getAssignedLeadsCount({ pageNumber: 1, pageSize: 1 }),
    getLeadStatusCounts({}, { forceRefresh: true }),
    getFollowUps(1, 100),
  ]);

  let myLeads = 0;
  if (leadCountResult.status === 'fulfilled') myLeads = readCount(leadCountResult.value);

  let hotLeads = 0;
  if (statusResult.status === 'fulfilled') {
    const raw = unwrap(statusResult.value);
    const counts = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : Array.isArray(raw?.items) ? raw.items : [];
    const hot = counts.find((item: any) => String(item?.status ?? item?.statusName ?? '').trim().toLowerCase() === 'hot leads');
    hotLeads = Number(hot?.count ?? hot?.totalCount ?? 0) || 0;
  }

  let todayFollowUps: FollowUp[] = [];
  if (followUpsResult.status === 'fulfilled') {
    todayFollowUps = followUpsResult.value.data
      .filter(item => dateKey(item.scheduledDate) === todayKey)
      .sort((a, b) => `${a.scheduledTime ?? ''}`.localeCompare(`${b.scheduledTime ?? ''}`));
  }

  return {
    myLeads,
    dueToday: todayFollowUps.filter(item => !isFollowUpDone(item)).length,
    // Backend overdue count is not available yet; keep the card connected to a future implementation.
    overdue: 0,
    hotLeads,
    todayFollowUps,
  };
}
