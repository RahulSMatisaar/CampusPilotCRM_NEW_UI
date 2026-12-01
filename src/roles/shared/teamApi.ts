import axios from 'axios';
import { ENV } from '../../../config/env';
import { store } from '../../store';

/*
 * Team data for the reporting manager and admin "Team" tab.
 * Both calls are on the auth server and are limited by the server to the logged-in user:
 *   GET /Users/my-counsellors          reporting manager: their counsellors, admin: all counsellors
 *   GET /Users/my-reporting-managers   admin only
 * Each person already comes with their counts (leads, due today, overdue, hot ...),
 * so the screen needs one call per list.
 */

export interface TeamMember {
  loginId: number;
  /** Display code from the numbering scheme (e.g. CNS-2627-0001). */
  personCode?: string | null;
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

const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

async function fetchPeople(path: 'my-counsellors' | 'my-reporting-managers'): Promise<TeamMember[]> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users/${path}`, authConfig());
  const rows = rowsFrom(response?.data);

  const people = rows.map((row: any): TeamMember => {
    const active = field(row, 'isActive', 'active', 'isEnabled');
    return {
      loginId: num(field(row, 'loginId', 'userId', 'personId', 'id')),
      personCode: field(row, 'personCode', 'code', 'employeeCode') ?? null,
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
  ]);

  if (
    counselorsResult.status === 'rejected' &&
    (!includeManagers || managersResult.status === 'rejected')
  ) {
    throw counselorsResult.reason;
  }

  return {
    counselors: counselorsResult.status === 'fulfilled' ? counselorsResult.value : [],
    managers: managersResult.status === 'fulfilled' ? managersResult.value : [],
  };
}