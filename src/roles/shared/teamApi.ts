import axios from 'axios';
import { ENV } from '../../../config/env';
import { store } from '../../store';

/*
 * Team data for the reporting manager and admin "Team" tab.
<<<<<<< HEAD
 * Both calls are on the auth server and are limited by the server to the logged-in user:
 *   GET /Users/my-counsellors          reporting manager: their counsellors, admin: all counsellors
 *   GET /Users/my-reporting-managers   admin only
 * Each person already comes with their counts (leads, due today, overdue, hot ...),
 * so the screen needs one call per list.
 */

export interface TeamMember {
  loginId: number;
  name: string;
  email?: string | null;
  mobile?: string | null;
  isActive: boolean;
  totalLeads: number;
  /** Follow-ups due today. */
  today: number;
  overdue: number;
  hot: number;
  todayMeetings: number;
  studentsAdmitted: number;
  conversionPercent: number;
  contactedLeads: number;
  lastCheckInAt?: string | null;
  lastCheckInLocation?: string | null;
}

export type TeamCounselor = TeamMember;
export type TeamManager = TeamMember;

export interface TeamOverview {
  counselors: TeamMember[];
  managers: TeamMember[];
}

const num = (value: unknown): number => {
  if (value === null || value === undefined || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const field = (row: any, ...names: string[]): any => {
  if (!row || typeof row !== 'object') return undefined;
  for (const name of names) {
    if (row[name] !== undefined && row[name] !== null) return row[name];
    const actual = Object.keys(row).find(key => key.toLowerCase() === name.toLowerCase());
    if (actual && row[actual] !== undefined && row[actual] !== null) return row[actual];
  }
  return undefined;
};

const rowsFrom = (body: any): any[] => {
  if (Array.isArray(body)) return body;
  for (const key of ['data', 'items', 'results', 'result', 'users', 'people']) {
    const nested = field(body, key);
    if (Array.isArray(nested)) return nested;
    if (nested && typeof nested === 'object') {
      const rows = rowsFrom(nested);
      if (rows.length) return rows;
    }
  }
  return [];
};

=======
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

>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

<<<<<<< HEAD
async function fetchPeople(path: 'my-counsellors' | 'my-reporting-managers'): Promise<TeamMember[]> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users/${path}`, authConfig());
  const rows = rowsFrom(response?.data);

  const people = rows.map((row: any): TeamMember => {
    const active = field(row, 'isActive', 'active', 'isEnabled');
    return {
      loginId: num(field(row, 'loginId', 'userId', 'personId', 'id')),
      name: String(field(row, 'fullName', 'name', 'displayName') ?? '').trim() || 'Unnamed',
      email: field(row, 'email', 'emailAddress') ?? null,
      mobile: field(row, 'mobileNumber', 'mobile', 'phoneNumber') ?? null,
      isActive: active === undefined ? true : active === true || active === 1 || String(active).toLowerCase() === 'true',
      totalLeads: num(field(row, 'totalLeads', 'leadCount', 'totalLeadCount')),
      today: num(field(row, 'today', 'dueToday', 'todayFollowUps', 'todayFollowups')),
      overdue: num(field(row, 'overdue', 'overdueCount', 'overdueFollowUps', 'overdueFollowups')),
      hot: num(field(row, 'hot', 'hotLeads', 'hotLeadCount')),
      todayMeetings: num(field(row, 'todayMeetings', 'meetingsToday')),
      studentsAdmitted: num(field(row, 'studentsAdmitted', 'admittedStudents', 'admissionCount')),
      conversionPercent: num(field(row, 'conversionPercent', 'conversionRate')),
      contactedLeads: num(field(row, 'contactedLeads', 'leadsContacted', 'contactedLeadCount')),
      lastCheckInAt: field(row, 'lastCheckInAt', 'lastCheckinAt') ?? null,
      lastCheckInLocation: field(row, 'lastCheckInLocation', 'lastCheckinLocation') ?? null,
    };
  });

  // The server can send the same person more than once (for example a counsellor who is
  // listed under two managers). Show each person once, so rows and totals are not doubled.
  const seen = new Set<number>();
  return people.filter((person: TeamMember) => {
    if (!person.loginId) return false;
    if (seen.has(person.loginId)) return false;
    seen.add(person.loginId);
    return true;
  });
}

/**
 * Loads everything the Team tab needs. A list that fails is left empty;
 * the call only throws when nothing could be loaded at all.
 */
export async function getTeamOverview(includeManagers: boolean): Promise<TeamOverview> {
  const [counselorsResult, managersResult] = await Promise.allSettled([
    fetchPeople('my-counsellors'),
    includeManagers ? fetchPeople('my-reporting-managers') : Promise.resolve([] as TeamMember[]),
=======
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
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
  ]);

  if (
    counselorsResult.status === 'rejected' &&
    (!includeManagers || managersResult.status === 'rejected')
  ) {
    throw counselorsResult.reason;
  }

<<<<<<< HEAD
  return {
    counselors: counselorsResult.status === 'fulfilled' ? counselorsResult.value : [],
    managers: managersResult.status === 'fulfilled' ? managersResult.value : [],
=======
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
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
  };
}
