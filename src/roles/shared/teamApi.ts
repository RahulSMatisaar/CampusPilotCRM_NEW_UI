import axios from 'axios';
import { ENV } from '../../../config/env';
import { store } from '../../store';

/*
 * Team data for the reporting manager and admin "Team" tab.
 * The server limits every one of these calls by the logged-in role:
 *  - reporting manager: only their own counsellors
 *  - admin: all counsellors, and the reporting-manager list
 */

export interface TeamCounselor {
  loginId: number;
  name: string;
  campus?: string | null;
  location?: string | null;
  capacity?: number | null;
  assignedLeads: number;
  activeLeads: number;
  pendingLeads: number;
  capacityStatus?: string | null;
  /** 'Active' / 'Inactive' from /Counselor/status/all (may be missing). */
  status?: string | null;
}

export interface TeamManager {
  id: number;
  loginId?: string | number | null;
  name: string;
  campus?: string | null;
  location?: string | null;
  capacity?: number | null;
  assignedLeads: number;
  activeLeads: number;
  pendingLeads: number;
  capacityStatus?: string | null;
  activeToday?: boolean;
}

export interface TeamSummary {
  totalCounsellors: number;
  activeToday: number;
  belowCapacity: number;
  atCapacity: number;
  aboveCapacity: number;
}

export interface ManagerSummary {
  totalManagers: number;
  activeTodayCount: number;
  aboveCapacityCount: number;
  totalAssignedLeads: number;
}

export interface TeamOverview {
  counselors: TeamCounselor[];
  summary: TeamSummary | null;
  managers: TeamManager[];
  managerSummary: ManagerSummary | null;
}

const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

async function fetchCounselors(): Promise<TeamCounselor[]> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/Counselor/counselors`, {
    ...authConfig(),
    params: { PageNumber: 1, PageSize: 100 },
  });
  const body = response?.data;
  const rows = body?.data?.data ?? body?.data ?? [];
  if (!Array.isArray(rows)) return [];
  return rows.map((row: any) => ({
    loginId: num(row?.loginId),
    name: String(row?.name ?? '').trim() || 'Unnamed',
    campus: row?.campus ?? null,
    location: row?.location ?? null,
    capacity: row?.capacity ?? null,
    assignedLeads: num(row?.assignedLeads),
    activeLeads: num(row?.activeLeads),
    pendingLeads: num(row?.pendingLeads),
    capacityStatus: row?.capacityStatus ?? null,
  }));
}

async function fetchStatuses(): Promise<Record<string, string>> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/Counselor/status/all`, authConfig());
  const rows = response?.data?.data ?? [];
  const result: Record<string, string> = {};
  if (Array.isArray(rows)) {
    rows.forEach((row: any) => {
      if (row?.counselorLoginId !== undefined) {
        result[String(row.counselorLoginId)] = String(row?.currentStatus ?? '');
      }
    });
  }
  return result;
}

async function fetchSummary(): Promise<TeamSummary | null> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/Counselor/summary`, authConfig());
  const body = response?.data;
  const root = body?.totalCounsellors !== undefined ? body : body?.data;
  if (!root || root.totalCounsellors === undefined) return null;
  return {
    totalCounsellors: num(root.totalCounsellors),
    activeToday: num(root.activeToday),
    belowCapacity: num(root.belowCapacity),
    atCapacity: num(root.atCapacity),
    aboveCapacity: num(root.aboveCapacity),
  };
}

async function fetchManagers(): Promise<{ managers: TeamManager[]; summary: ManagerSummary | null }> {
  const response = await axios.get(`${ENV.LEAD_API_URL}/ReportingManager`, {
    ...authConfig(),
    params: { Page: 1, PageSize: 100 },
  });
  const body = response?.data;
  const root = body?.data && typeof body.data === 'object' ? body.data : body;
  const rows = Array.isArray(root?.managers) ? root.managers : [];
  const summary = root?.summary;
  return {
    managers: rows.map((row: any) => ({
      id: num(row?.id ?? row?.loginId),
      loginId: row?.loginId ?? null,
      name: String(row?.name ?? '').trim() || 'Unnamed',
      campus: row?.campus && row.campus !== '—' ? row.campus : null,
      location: row?.location && row.location !== '—' ? row.location : null,
      capacity: row?.capacity ?? null,
      assignedLeads: num(row?.assignedLeads),
      activeLeads: num(row?.activeLeads),
      pendingLeads: num(row?.pendingLeads),
      capacityStatus: row?.capacityStatus ?? null,
      activeToday: Boolean(row?.activeToday),
    })),
    summary: summary
      ? {
          totalManagers: num(summary.totalManagers),
          activeTodayCount: num(summary.activeTodayCount),
          aboveCapacityCount: num(summary.aboveCapacityCount),
          totalAssignedLeads: num(summary.totalAssignedLeads),
        }
      : null,
  };
}

/**
 * Loads everything the Team tab needs in one go. A part that fails is left
 * empty; the call only throws when nothing could be loaded at all.
 */
export async function getTeamOverview(includeManagers: boolean): Promise<TeamOverview> {
  const [counselorsResult, statusesResult, summaryResult, managersResult] = await Promise.allSettled([
    fetchCounselors(),
    fetchStatuses(),
    fetchSummary(),
    includeManagers ? fetchManagers() : Promise.resolve({ managers: [] as TeamManager[], summary: null }),
  ]);

  if (
    counselorsResult.status === 'rejected' &&
    (!includeManagers || managersResult.status === 'rejected')
  ) {
    throw counselorsResult.reason;
  }

  const statuses = statusesResult.status === 'fulfilled' ? statusesResult.value : {};
  const counselors =
    counselorsResult.status === 'fulfilled'
      ? counselorsResult.value.map(item => ({ ...item, status: statuses[String(item.loginId)] ?? null }))
      : [];

  return {
    counselors,
    summary: summaryResult.status === 'fulfilled' ? summaryResult.value : null,
    managers: managersResult.status === 'fulfilled' ? managersResult.value.managers : [],
    managerSummary: managersResult.status === 'fulfilled' ? managersResult.value.summary : null,
  };
}
