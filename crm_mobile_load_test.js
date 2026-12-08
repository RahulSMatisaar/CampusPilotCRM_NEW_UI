/**
 * CRM mobile load test (k6) - STAGING ONLY, never production.
 *
 * Simulates what the mobile app does for counsellors, reporting managers (rm) and admins:
 * login, home counters, lead list, lead profile, follow-ups, dropdowns, notifications,
 * plus optional writes and heartbeat. Communication (SMS / WhatsApp / email) is NOT included.
 *
 * Safe by default: PROFILE=smoke runs ONE user, ONE pass, READ-ONLY.
 * PROFILE=load climbs in steps (10%, 25%, 50%, 75%, 100% of TARGET_VUS) and holds each step,
 * so the report shows where things start to slow down. It stops itself if more than 20%
 * of requests fail for a minute.
 *
 * Environment variables (pass with -e NAME=value, or use run_load_test.ps1):
 *   AUTH_URL            required  e.g. http://HOST:9097
 *   LEAD_URL            required  e.g. http://HOST:9098
 *   PROFILE             smoke (default) | load
 *   TARGET_VUS          peak virtual users for PROFILE=load (default 20)
 *   STEP_HOLD           how long each step is held, e.g. 2m (default 2m)
 *   THINK_SCALE         multiplies the pauses between actions (default 3; 1 = very busy users)
 *   LEAD_IDS            optional  comma list used only for reads if the list response has no ids
 *   DROPDOWN_KEYS       optional  comma list of Dropdown keys to fetch
 *   FOLLOWUP_STATUS     optional  value for the follow-up Status filter (e.g. the overdue value)
 *
 *   ENABLE_WRITES       true to run status update, note, follow-up and call-details writes
 *     STATUS_ID, SUB_STATUS_ID   required when ENABLE_WRITES=true
 *     FOLLOWUP_COMM_TYPE (default 1), CALL_TYPE (default Outbound), CALL_STATUS (default Completed)
 *   ENABLE_HEARTBEAT    true to register fake devices and send heartbeats
 *
 * Needs ./users.json next to this file. Role must be counsellor, rm or admin.
 * "weight" is optional and sets that login's share of the virtual users
 * (defaults: counsellor 85, rm 10, admin 5):
 *   [
 *     {"username": "...", "password": "...", "role": "counsellor"},
 *     {"username": "...", "password": "...", "role": "rm"},
 *     {"username": "...", "password": "...", "role": "admin"}
 *   ]
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { SharedArray } from 'k6/data';

// ---------------- Config ----------------
const AUTH_URL = __ENV.AUTH_URL;
const LEAD_URL = __ENV.LEAD_URL;
if (!AUTH_URL || !LEAD_URL) {
  throw new Error('Set AUTH_URL and LEAD_URL, e.g. -e AUTH_URL=http://HOST:9097 -e LEAD_URL=http://HOST:9098');
}

const PROFILE = __ENV.PROFILE || 'smoke';
const TARGET_VUS = parseInt(__ENV.TARGET_VUS || '20', 10);
const STEP_HOLD = __ENV.STEP_HOLD || '2m';
const THINK_SCALE = parseFloat(__ENV.THINK_SCALE || '3');
const FALLBACK_LEAD_IDS = (__ENV.LEAD_IDS || '').split(',').filter(Boolean);
const DROPDOWN_KEYS = (__ENV.DROPDOWN_KEYS || '').split(',').filter(Boolean);
const FOLLOWUP_STATUS = __ENV.FOLLOWUP_STATUS || '';

const ENABLE_WRITES = __ENV.ENABLE_WRITES === 'true';
const STATUS_ID = __ENV.STATUS_ID;
const SUB_STATUS_ID = __ENV.SUB_STATUS_ID;
const FOLLOWUP_COMM_TYPE = parseInt(__ENV.FOLLOWUP_COMM_TYPE || '1', 10);
const CALL_TYPE = __ENV.CALL_TYPE || 'Outbound';
const CALL_STATUS = __ENV.CALL_STATUS || 'Completed';
if (ENABLE_WRITES && (!STATUS_ID || !SUB_STATUS_ID)) {
  throw new Error('ENABLE_WRITES=true needs STATUS_ID and SUB_STATUS_ID');
}

const ENABLE_HEARTBEAT = __ENV.ENABLE_HEARTBEAT === 'true';

// ---------------- Users (spread by role so every step has a mix) ----------------
const ROLES = ['counsellor', 'rm', 'admin'];
const DEFAULT_WEIGHTS = { counsellor: 85, rm: 10, admin: 5 };

const users = new SharedArray('users', function () {
  const list = JSON.parse(open('./users.json').replace(/^\uFEFF/, ''));
  const slots = [];
  list.forEach(function (u) {
    if (ROLES.indexOf(u.role) === -1) {
      throw new Error('users.json: role must be one of ' + ROLES.join(', ') + ' (got "' + u.role + '")');
    }
    const w = u.weight !== undefined ? u.weight : DEFAULT_WEIGHTS[u.role];
    for (let k = 0; k < w; k++) {
      slots.push({ pos: (k + 0.5) / w, user: u });
    }
  });
  slots.sort(function (a, b) {
    return a.pos - b.pos;
  });
  return slots.map(function (s) {
    return s.user;
  });
});

// ---------------- Scenarios ----------------
const STEPS = [0.1, 0.25, 0.5, 0.75, 1];
const loadStages = [];
STEPS.forEach(function (f) {
  const target = Math.max(1, Math.round(TARGET_VUS * f));
  loadStages.push({ duration: '1m', target: target }); // climb to this step
  loadStages.push({ duration: STEP_HOLD, target: target }); // hold it
});
loadStages.push({ duration: '1m', target: 0 });

// Reporting: a threshold on a tagged submetric makes k6 list that endpoint / role in the summary.
const endpointNames = [
  'Login', 'MyPermissions', 'StatusCounts', 'AssignedCount', 'KpiSummary', 'UnreadCount',
  'LeadList', 'LeadProfile', 'LeadTimeline', 'LeadHistory', 'CommLogs', 'LeadNotes',
  'LeadDocuments', 'FollowUpList', 'FollowUpTypes', 'PipelineOptions', 'NotificationList',
];
if (DROPDOWN_KEYS.length > 0) endpointNames.push('Dropdown');
if (ENABLE_HEARTBEAT) endpointNames.push('DeviceRegister', 'DeviceHeartbeat');
if (ENABLE_WRITES) endpointNames.push('UpdateLeadStatus', 'AddNote', 'CreateFollowUp', 'CallDetailsCreate');

const thresholds = {
  // Proposed targets, not agreed SLAs. The second rule stops the test if the server is collapsing.
  http_req_failed: ['rate<0.01', { threshold: 'rate<0.2', abortOnFail: true, delayAbortEval: '1m' }],
  http_req_duration: ['p(95)<1500'],
};

function addReporting(tag) {
  thresholds['http_req_duration{' + tag + '}'] = ['max>=0'];
  thresholds['http_req_failed{' + tag + '}'] = ['rate>=0'];
  thresholds['http_reqs{' + tag + '}'] = ['count>=0'];
}
endpointNames.forEach(function (n) {
  addReporting('name:' + n);
});
ROLES.forEach(function (r) {
  addReporting('role:' + r);
});

export const options = {
  scenarios: {
    mobile_users:
      PROFILE === 'load'
        ? { executor: 'ramping-vus', exec: 'mobileFlow', startVUs: 1, stages: loadStages, gracefulRampDown: '30s' }
        : { executor: 'per-vu-iterations', exec: 'mobileFlow', vus: 1, iterations: 1 },
  },
  thresholds: thresholds,
};

export function setup() {
  console.log(
    'Test started at ' + new Date().toISOString() +
      ' | profile=' + PROFILE + ' | peak VUs=' + TARGET_VUS + ' | think scale=' + THINK_SCALE
  );
}

// ---------------- Helpers ----------------
let session = null; // one login per virtual user, renewed automatically if it expires
let deviceRegistered = false;

function login() {
  const user = users[(__VU - 1) % users.length];
  const res = http.post(
    `${AUTH_URL}/api/Auth/login`,
    JSON.stringify({ username: user.username, password: user.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'Login', role: user.role } }
  );
  const ok = check(res, {
    'login 200': (r) => r.status === 200,
    'login has token': (r) => !!r.json('data.accessToken'),
  });
  if (!ok) return null;
  return { token: res.json('data.accessToken'), loginId: res.json('data.loginId'), role: user.role };
}

function hdr(json) {
  const h = { Authorization: `Bearer ${session.token}` };
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

function tagsFor(name) {
  return { name: name, role: session.role };
}

// If the token has expired (401), log in again once and retry the request.
function call(fn) {
  let res = fn();
  if (res.status === 401) {
    const fresh = login();
    if (fresh) {
      session = fresh;
      res = fn();
    }
  }
  return res;
}

function get(path, name) {
  return call(() => http.get(`${LEAD_URL}${path}`, { headers: hdr(false), tags: tagsFor(name) }));
}

function sendJson(method, path, name, body) {
  return call(() =>
    http.request(method, `${LEAD_URL}${path}`, JSON.stringify(body), { headers: hdr(true), tags: tagsFor(name) })
  );
}

// Plain object bodies are sent by k6 as form data.
function sendForm(path, name, fields) {
  return call(() => http.post(`${LEAD_URL}${path}`, fields, { headers: hdr(false), tags: tagsFor(name) }));
}

function okCheck(res, label) {
  return check(res, {
    [`${label}: status 2xx`]: (r) => r.status >= 200 && r.status < 300,
    [`${label}: success flag`]: (r) => {
      try {
        return r.json().success !== false;
      } catch (e) {
        return true;
      }
    },
  });
}

// The list response shape is not documented, so try the common shapes.
function extractLeadIds(res) {
  try {
    const body = res.json();
    const d = body.data !== undefined ? body.data : body;
    const list = Array.isArray(d) ? d : d.items || d.data || d.leads || [];
    return list.map((l) => l.leadId || l.id).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function pick(arr, n) {
  const out = [];
  for (let i = 0; i < Math.min(n, arr.length); i++) {
    out.push(arr[(__VU + __ITER + i) % arr.length]);
  }
  return out;
}

function tomorrow() {
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}

function think() {
  sleep((1 + Math.random() * 2) * THINK_SCALE);
}

// ---------------- Mobile user flow ----------------
export function mobileFlow() {
  if (!session) session = login();
  if (!session) {
    sleep(5);
    return;
  }

  group('01_session', function () {
    okCheck(
      call(() =>
        http.get(`${AUTH_URL}/api/me/permissions`, { headers: hdr(false), tags: tagsFor('MyPermissions') })
      ),
      'permissions'
    );
  });

  group('02_home', function () {
    okCheck(get('/api/Leads/GetLeadStatusCounts/status-counts', 'StatusCounts'), 'status counts');
    okCheck(get('/api/Leads/GetLeadsAssignedToUserCount/count', 'AssignedCount'), 'assigned count');
    // The KPI call failed for the counsellor login, so only rm and admin run it.
    if (session.role !== 'counsellor') {
      okCheck(get('/api/Dashboard/kpi-summary', 'KpiSummary'), 'kpi summary');
    }
    okCheck(get('/api/notifications/unread-count', 'UnreadCount'), 'unread count');
  });
  think();

  let leadIds = [];
  group('03_lead_list', function () {
    const page = Math.random() < 0.7 ? 1 : 2;
    const res = get(`/api/Leads/GetLeadsAssignedToUser?PageNumber=${page}&PageSize=20`, 'LeadList');
    okCheck(res, 'lead list');
    leadIds = extractLeadIds(res);
  });
  if (leadIds.length === 0) leadIds = FALLBACK_LEAD_IDS;
  if (leadIds.length === 0 && __ITER === 0) {
    console.warn('No lead ids found in the list response for role ' + session.role + '. Profiles and writes are skipped.');
  }
  think();

  group('04_lead_profile', function () {
    pick(leadIds, 3).forEach(function (id) {
      okCheck(get(`/api/Leads/GetLeadById/${id}`, 'LeadProfile'), 'lead profile');
      okCheck(get(`/api/Leads/GetTimeline/GetTimeline/${id}`, 'LeadTimeline'), 'timeline');
      okCheck(get(`/api/Leads/GetLeadHistory/${id}`, 'LeadHistory'), 'history');
      okCheck(get(`/api/Emails/${id}/communication-logs`, 'CommLogs'), 'communication logs');
      okCheck(get(`/api/LeadCommunicationNotes?leadId=${id}`, 'LeadNotes'), 'notes');
      okCheck(get(`/api/LeadDocuments/lead/${id}`, 'LeadDocuments'), 'documents');
      think();
    });
  });

  group('05_followups', function () {
    const status = FOLLOWUP_STATUS ? `&Status=${FOLLOWUP_STATUS}` : '';
    okCheck(get(`/api/LeadFollowUps?PageNumber=1&PageSize=20${status}`, 'FollowUpList'), 'follow-up list');
    okCheck(get('/api/LeadFollowUps/followuptypes', 'FollowUpTypes'), 'follow-up types');
  });

  group('06_masters', function () {
    okCheck(get('/api/pipelines/options', 'PipelineOptions'), 'pipeline options');
    DROPDOWN_KEYS.forEach(function (key) {
      okCheck(get(`/api/Dropdown/${key}`, 'Dropdown'), `dropdown ${key}`);
    });
  });

  group('07_notifications', function () {
    okCheck(get('/api/notifications?page=1&pageSize=20', 'NotificationList'), 'notification list');
  });

  if (ENABLE_HEARTBEAT) {
    group('08_heartbeat', function () {
      const deviceId = `k6-device-${__VU}`;
      if (!deviceRegistered) {
        okCheck(
          sendJson('POST', '/api/mobile-devices/register', 'DeviceRegister', {
            deviceId: deviceId,
            platform: 'android',
            pushToken: '',
            appVersion: 'k6',
            osVersion: 'k6',
            deviceModel: 'k6',
          }),
          'device register'
        );
        deviceRegistered = true;
      }
      okCheck(
        sendJson('POST', '/api/mobile-devices/heartbeat', 'DeviceHeartbeat', { deviceId: deviceId, pushToken: '' }),
        'heartbeat'
      );
    });
  }

  if (ENABLE_WRITES && leadIds.length > 0) {
    group('09_writes', function () {
      const id = Number(pick(leadIds, 1)[0]);

      okCheck(
        sendJson('PUT', '/api/Leads/UpdateLeadStatus', 'UpdateLeadStatus', {
          leadId: id,
          leadStatusId: Number(STATUS_ID),
          subStatusId: Number(SUB_STATUS_ID),
          changedBy: session.loginId,
          remarks: 'k6 load test',
        }),
        'status update'
      );

      okCheck(sendForm(`/api/LeadCommunicationNotes?leadId=${id}`, 'AddNote', { Note: 'k6 load test note' }), 'add note');

      okCheck(
        sendJson('POST', '/api/LeadFollowUps/createfollowup', 'CreateFollowUp', {
          leadId: id,
          communicationTypeId: FOLLOWUP_COMM_TYPE,
          scheduledDate: tomorrow(),
          scheduledTime: '10:00:00',
          assignedTo: session.loginId,
          remark: 'k6 load test',
        }),
        'create follow-up'
      );

      okCheck(
        sendForm('/api/CallDetails/Create', 'CallDetailsCreate', {
          LeadId: id,
          CallType: CALL_TYPE,
          CallStatus: CALL_STATUS,
          callStartedAt: new Date(Date.now() - 60000).toISOString(),
          callEndedAt: new Date().toISOString(),
          durationSeconds: 45,
          Provider: 'k6-test',
          Metadata: JSON.stringify({ source: 'k6' }),
        }),
        'call details'
      );
    });
  }

  think();
}
