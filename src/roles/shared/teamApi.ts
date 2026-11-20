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
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const authConfig = () => ({
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
});

async function fetchPeople(path: 'my-counsellors' | 'my-reporting-managers'): Promise<TeamMember[]> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users/${path}`, authConfig());
  const body = response?.data;
  const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];

  const people = rows.map((row: any): TeamMember => ({
    loginId: num(row?.loginId ?? row?.personId),
    name: String(row?.fullName ?? row?.name ?? '').trim() || 'Unnamed',
    email: row?.email ?? null,
    mobile: row?.mobileNumber ?? null,
    isActive: row?.isActive !== false,
    totalLeads: num(row?.totalLeads),
    today: num(row?.today),
    overdue: num(row?.overdue),
    hot: num(row?.hot),
    todayMeetings: num(row?.todayMeetings),
    studentsAdmitted: num(row?.studentsAdmitted),
    conversionPercent: num(row?.conversionPercent),
    contactedLeads: num(row?.contactedLeads),
    lastCheckInAt: row?.lastCheckInAt ?? null,
    lastCheckInLocation: row?.lastCheckInLocation ?? null,
  }));

  // The server can send the same person more than once (for example a counsellor who is
  // listed under two managers). Show each person once, so rows and totals are not doubled.
  const seen = new Set<number>();
  return people.filter((person: TeamMember) => {
    if (!person.loginId) return true;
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
