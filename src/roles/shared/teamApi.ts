import axios from 'axios';
import { ENV } from '../../../config/env';
import { store } from '../../store';

/*
 * Team data for the reporting manager and admin "Team" tab. Both calls are on the auth server
 * and are limited by the server to the logged-in user:
 *   GET /Users/my-reporting-managers   admin: every reporting manager, each with their
 *                                      counsellors nested inside ("counsellors": [...]).
 *   GET /Users/my-counsellors          reporting manager: their own counsellors.
 * Each person already comes with their counts (leads, due today, overdue, hot ...).
 * For the admin one call is enough: the counsellor list is built from the nested counsellors.
 */

export interface TeamMember {
  /** Unique row id. Use this for list keys. */
  personId: number;
  /** Login of the person. Null when they have no login yet (then they cannot own leads). */
  loginId: number | null;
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
  /** Counsellors only: who they report to. */
  reportingManagerName?: string | null;
  /** Managers only: how many counsellors sit under them. */
  counsellorsCount?: number;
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

const toMember = (row: any): TeamMember => {
  const active = field(row, 'isActive', 'active', 'isEnabled');
  // When the server sends a loginId key, trust it as is, including null. Falling back to the
  // personId would point at somebody else's leads, because the two ids are different numbers.
  const hasLoginKey = !!row && Object.prototype.hasOwnProperty.call(row, 'loginId');
  const loginId = hasLoginKey
    ? (row.loginId === null || row.loginId === undefined ? null : num(row.loginId))
    : num(field(row, 'userId', 'personId', 'id')) || null;
  const personId = num(field(row, 'personId', 'id', 'loginId', 'userId'));
  return {
    personId,
    loginId,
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
    reportingManagerName: field(row, 'reportingManagerName', 'reportingManager') ?? null,
    counsellorsCount: field(row, 'counsellorsCount') === undefined ? undefined : num(field(row, 'counsellorsCount')),
  };
};

// Show each person once, so rows and totals are not doubled.
const uniqueById = (people: TeamMember[]): TeamMember[] => {
  const seen = new Set<number>();
  return people.filter(person => {
    const key = person.personId || person.loginId || 0;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// A counsellor row with no login is an unfinished or duplicate record (the same person is often
// listed again with a login), so it is left out of the counsellor list.
const hasLogin = (person: TeamMember) => !!person.loginId;

/** Reporting manager: their counsellors. */
async function fetchMyCounsellors(): Promise<TeamMember[]> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users/my-counsellors`, authConfig());
  return uniqueById(rowsFrom(response?.data).map(toMember));
}

/** Admin: every reporting manager with their counsellors nested inside. */
async function fetchManagersWithCounsellors(): Promise<TeamOverview> {
  const response = await axios.get(`${ENV.AUTH_API_URL}/Users/my-reporting-managers`, authConfig());
  const rows = rowsFrom(response?.data);

  const managers = uniqueById(rows.map(toMember));
  // The server nests everyone who reports to a manager under "counsellors", including other
  // reporting managers (there is no role field to tell them apart). A person who is in the manager
  // list is a manager, so keep them out of the counsellor list or they are counted twice.
  const managerIds = new Set(managers.map(m => m.personId).filter(id => id > 0));
  const counselors = uniqueById(
    rows.flatMap((row: any) => {
      const nested = field(row, 'counsellors', 'counselors');
      const managerName = String(field(row, 'fullName', 'name') ?? '').trim() || null;
      return Array.isArray(nested)
        ? nested.map(toMember).map(c => ({ ...c, reportingManagerName: c.reportingManagerName ?? managerName }))
        : [];
    }).filter((c: TeamMember) => !managerIds.has(c.personId) && hasLogin(c)),
  );
  return { counselors, managers };
}

/** Loads everything the Team tab needs. Throws when the call fails. */
export async function getTeamOverview(includeManagers: boolean): Promise<TeamOverview> {
  if (includeManagers) return fetchManagersWithCounsellors();
  return { counselors: (await fetchMyCounsellors()).filter(hasLogin), managers: [] };
}
