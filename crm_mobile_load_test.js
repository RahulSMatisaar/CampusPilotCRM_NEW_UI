/**
 * CRM mobile load test (k6) - STAGING ONLY, never production.
 *
 * Simulates what a counsellor's mobile app does: login, home counters, lead list,
 * lead profile, follow-ups, dropdowns, notifications, plus optional writes,
 * heartbeat and message sending.
 *
 * Safe by default: PROFILE=smoke runs ONE user, ONE pass, READ-ONLY.
 *
 * Environment variables (pass with -e NAME=value):
 *   AUTH_URL            required  e.g. http://HOST:9097
 *   LEAD_URL            required  e.g. http://HOST:9098
 *   PROFILE             smoke (default) | load
 *   TARGET_VUS          peak virtual users for PROFILE=load (default 20)
 *   LEAD_IDS            optional  comma list used if the lead list response has no ids
 *   DROPDOWN_KEYS       optional  comma list of Dropdown keys to fetch
 *   FOLLOWUP_STATUS     optional  value for the follow-up Status filter (e.g. the overdue value)
 *
 *   ENABLE_WRITES       true to run status update, note, follow-up and call-log writes
 *     STATUS_ID, SUB_STATUS_ID   required when ENABLE_WRITES=true
 *     FOLLOWUP_COMM_TYPE (default 1), CALL_TYPE (default Outbound), CALL_STATUS (default Completed)
 *   ENABLE_HEARTBEAT    true to register fake devices and send heartbeats
 *   PREVIEW_TEMPLATE_ID, PREVIEW_COMM_TYPE   optional, runs Communication/preview (sends nothing)
 *
 *   ENABLE_SENDS        true to send REAL WhatsApp / SMS / email (tiny volume, team-owned recipients only)
 *     TEST_LEAD_ID, SEND_TO_MOBILE, SEND_TO_EMAIL, SMS_TEMPLATE_ID, WA_TEMPLATE_NAME, SEND_COUNT (default 3)
 *
 * Needs ./users.json next to this file: [{"username":"...","password":"..."}]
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
const PREVIEW_TEMPLATE_ID = __ENV.PREVIEW_TEMPLATE_ID;
const PREVIEW_COMM_TYPE = parseInt(__ENV.PREVIEW_COMM_TYPE || '1', 10);

const ENABLE_SENDS = __ENV.ENABLE_SENDS === 'true';
const SEND_COUNT = parseInt(__ENV.SEND_COUNT || '3', 10);
const TEST_LEAD_ID = __ENV.TEST_LEAD_ID;
const SEND_TO_MOBILE = __ENV.SEND_TO_MOBILE;
const SEND_TO_EMAIL = __ENV.SEND_TO_EMAIL;
const SMS_TEMPLATE_ID = __ENV.SMS_TEMPLATE_ID;
const WA_TEMPLATE_NAME = __ENV.WA_TEMPLATE_NAME;

const users = new SharedArray('users', function () {
  return JSON.parse(open('./users.json'));
});

// ---------------- Scenarios ----------------
const loadStages = [
  { duration: '1m', target: Math.max(1, Math.ceil(TARGET_VUS / 2)) },
  { duration: '3m', target: TARGET_VUS },
  { duration: '1m', target: 0 },
];

export const options = {
  scenarios: {
    counsellors:
      PROFILE === 'load'
        ? { executor: 'ramping-vus', exec: 'counsellorFlow', startVUs: 1, stages: loadStages, gracefulRampDown: '30s' }
        : { executor: 'per-vu-iterations', exec: 'counsellorFlow', vus: 1, iterations: 1 },
  },
  // Proposed targets, not agreed SLAs. Adjust once the product owner confirms them.
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500'],
  },
};

if (ENABLE_SENDS) {
  options.scenarios.sends = {
    executor: 'per-vu-iterations',
    exec: 'sendFlow',
    vus: 1,
    iterations: SEND_COUNT,
    startTime: '20s',
  };
}

// ---------------- Helpers ----------------
let session = null; // one login per virtual user, reused across iterations
let deviceRegistered = false;

function login() {
  const user = users[(__VU - 1) % users.length];
  const res = http.post(
    `${AUTH_URL}/api/Auth/login`,
    JSON.stringify({ username: user.username, password: user.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'Login' } }
  );
  const ok = check(res, {
    'login 200': (r) => r.status === 200,
    'login has token': (r) => !!r.json('data.accessToken'),
  });
  if (!ok) return null;
  return { token: res.json('data.accessToken'), loginId: res.json('data.loginId') };
}

function hdr(json) {
  const h = { Authorization: `Bearer ${session.token}` };
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

function get(path, name) {
  return http.get(`${LEAD_URL}${path}`, { headers: hdr(false), tags: { name } });
}

function sendJson(method, path, name, body) {
  return http.request(method, `${LEAD_URL}${path}`, JSON.stringify(body), { headers: hdr(true), tags: { name } });
}

// Plain object bodies are sent by k6 as form data.
function sendForm(path, name, fields) {
  return http.post(`${LEAD_URL}${path}`, fields, { headers: hdr(false), tags: { name } });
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
  sleep(1 + Math.random() * 2);
}

// ---------------- Counsellor flow ----------------
export function counsellorFlow() {
  if (!session) session = login();
  if (!session) {
    sleep(5);
    return;
  }

  group('01_session', function () {
    okCheck(
      http.get(`${AUTH_URL}/api/me/permissions`, { headers: hdr(false), tags: { name: 'MyPermissions' } }),
      'permissions'
    );
  });

  group('02_home', function () {
    okCheck(get('/api/Leads/GetLeadStatusCounts/status-counts', 'StatusCounts'), 'status counts');
    okCheck(get('/api/Leads/GetLeadsAssignedToUserCount/count', 'AssignedCount'), 'assigned count');
    okCheck(get('/api/Dashboard/kpi-summary', 'KpiSummary'), 'kpi summary');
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
    console.warn('No lead ids found in the list response. Set LEAD_IDS to test profiles and writes.');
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

  if (PREVIEW_TEMPLATE_ID && leadIds.length > 0) {
    group('08_communication_preview', function () {
      const id = pick(leadIds, 1)[0];
      okCheck(
        sendJson('POST', '/api/Communication/preview', 'CommPreview', {
          leadId: Number(id),
          templateId: Number(PREVIEW_TEMPLATE_ID),
          communicationType: PREVIEW_COMM_TYPE,
        }),
        'communication preview'
      );
    });
  }

  if (ENABLE_HEARTBEAT) {
    group('09_heartbeat', function () {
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
    group('10_writes', function () {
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

// ---------------- Message sending (real messages, tiny volume) ----------------
export function sendFlow() {
  if (!session) session = login();
  if (!session) return;
  if (!TEST_LEAD_ID) {
    console.warn('ENABLE_SENDS needs TEST_LEAD_ID (a lead whose contact details are team-owned).');
    return;
  }
  const leadId = Number(TEST_LEAD_ID);

  group('sends', function () {
    if (SEND_TO_MOBILE && SMS_TEMPLATE_ID) {
      okCheck(
        sendJson('POST', '/api/Communication/send-sms', 'SendSms', {
          leadId: leadId,
          mobileNumber: SEND_TO_MOBILE,
          templateId: Number(SMS_TEMPLATE_ID),
          message: 'k6 test message',
        }),
        'send sms'
      );
    }
    if (SEND_TO_MOBILE && WA_TEMPLATE_NAME) {
      okCheck(
        sendJson('POST', '/api/WhatsApp/send-single', 'SendWhatsApp', {
          leadId: leadId,
          recipientPhone: SEND_TO_MOBILE,
          templateName: WA_TEMPLATE_NAME,
          messageText: 'k6 test message',
        }),
        'send whatsapp'
      );
    }
    if (SEND_TO_EMAIL) {
      okCheck(
        sendForm('/api/Communication/send', 'SendEmail', {
          LeadId: leadId,
          To: SEND_TO_EMAIL,
          Subject: 'k6 test email',
          HtmlBody: '<p>k6 load test, please ignore.</p>',
        }),
        'send email'
      );
    }
  });
  sleep(10);
}
