/**
 * CRM mobile BREAK test (k6) - STAGING ONLY, never production.
 *
 * Each virtual user (VU) is one mobile app user: its own login, its own token refresh,
 * its own test leads. Roles per 100 VUs: 3 admin, 30 rm, 67 counsellor (role is read from
 * the login response, not trusted from users.json). VUs 1-3 are admin, 4-33 rm, 34-100 counsellor.
 *
 * Calling, SMS, WhatsApp, e-mail and team assign are NOT part of this test.
 * sendEmail / sendSms are always false.
 *
 * PROFILE=smoke : 3 VUs (admin, rm, counsellor) each do ONE tour of every action. Use this first.
 * PROFILE=load  : climbs through LEVELS, holds each level, and keeps going until the end
 *                 or until it hits the abort rule.
 *
 * Environment variables (run_load_test.ps1 sets them for you):
 *   AUTH_URL, LEAD_URL          required
 *   PROFILE                     smoke (default) | load
 *   LEVELS                      users per level, default 80,200,400,600,800,1000,1200,1500
 *   STEP_HOLD / CLIMB           default 2m / 30s per level
 *   THINK_SCALE                 multiplies the 1-3 s pause between actions (default 1)
 *   ENABLE_WRITES               true to create leads, follow-ups, status changes, edits, reassign
 *   SEED_LEADS                  leads each VU creates on its first iteration (default 5)
 *   PHONE_PREFIX                default 6 (10 digit numbers)
 *   REASSIGN_TARGETS            login ids admin may reassign test leads to (default 1405,1406)
 *   FOLLOWUP_COMM_TYPE          default 4
 *   CAMPAIGN_ID                 default 76
 *   ABORT_RATE                  stop when overall failures pass this share (default 0.2, 1 = never)
 *   RUN_ID                      number used in phone numbers
 *   LOG_ERRORS                  true to print the first rejected requests of each VU
 *
 * Failure types are counted separately (lt_* counters):
 *   lt_5xx, lt_timeout (10 s), lt_conn_error, lt_401_after_refresh   -> real failures
 *   lt_rejected_4xx, lt_rejected_logical                              -> validation / permission
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter } from 'k6/metrics';
import exec from 'k6/execution';

// ---------------- Config ----------------
const AUTH_URL = __ENV.AUTH_URL;
const LEAD_URL = __ENV.LEAD_URL;
if (!AUTH_URL || !LEAD_URL) {
  throw new Error('Set AUTH_URL and LEAD_URL, e.g. -e AUTH_URL=http://HOST:9097 -e LEAD_URL=http://HOST:9098');
}
const PROFILE = __ENV.PROFILE || 'smoke';
const LEVELS = (__ENV.LEVELS || '80,200,400,600,800,1000,1200,1500').split(',').map(function (x) { return parseInt(x, 10); });
const STEP_HOLD = __ENV.STEP_HOLD || '2m';
const CLIMB = __ENV.CLIMB || '30s';
const THINK_SCALE = parseFloat(__ENV.THINK_SCALE || '1');
const ENABLE_WRITES = __ENV.ENABLE_WRITES === 'true';
const SEED_LEADS = parseInt(__ENV.SEED_LEADS || '5', 10);
const PHONE_PREFIX = __ENV.PHONE_PREFIX || '6';
const REASSIGN_TARGETS = (__ENV.REASSIGN_TARGETS || '1405,1406').split(',').map(Number).filter(Boolean);
const FOLLOWUP_COMM_TYPE = parseInt(__ENV.FOLLOWUP_COMM_TYPE || '4', 10);
const CAMPAIGN_ID = __ENV.CAMPAIGN_ID === 'null' ? null : parseInt(__ENV.CAMPAIGN_ID || '76', 10);
const ABORT_RATE = parseFloat(__ENV.ABORT_RATE || '0.2');
const LOG_ERRORS = __ENV.LOG_ERRORS === 'true';
const TAG_NAME = 'LoadTest by Developer';
const REQ_TIMEOUT = '10s'; // backend rule: slower than 10 s is a failure

// Only 5xx and "no response" count as failed requests. 4xx are counted separately below.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 499 }));

// ---------------- Metrics ----------------
const c5xx = new Counter('lt_5xx');
const cTimeout = new Counter('lt_timeout');
const cConn = new Counter('lt_conn_error');
const c401 = new Counter('lt_401_after_refresh');
const cRejected = new Counter('lt_rejected_4xx');
const cLogical = new Counter('lt_rejected_logical');
const cCreated = new Counter('lt_leads_created');

// ---------------- Users ----------------
const ROLES = ['counsellor', 'rm', 'admin'];
const users = new SharedArray('users', function () {
  const list = JSON.parse(open('./users.json').replace(/^\uFEFF/, ''));
  list.forEach(function (u) {
    if (ROLES.indexOf(u.role) === -1) throw new Error('users.json: role must be counsellor, rm or admin (got "' + u.role + '")');
  });
  return list;
});

function poolIndexes(role) {
  const out = [];
  for (let i = 0; i < users.length; i++) if (users[i].role === role) out.push(i);
  return out;
}

// 100 VUs = 3 admin + 30 rm + 67 counsellor, each VU gets its own login while the pool lasts.
function userForVu(v) {
  if (PROFILE === 'smoke') {
    const r = ['admin', 'rm', 'counsellor'][(v - 1) % 3];
    return users[poolIndexes(r)[0]];
  }
  const bucket = (v - 1) % 100;
  const k = Math.floor((v - 1) / 100);
  let role, idx;
  if (bucket < 3) { role = 'admin'; idx = k * 3 + bucket; }
  else if (bucket < 33) { role = 'rm'; idx = k * 30 + (bucket - 3); }
  else { role = 'counsellor'; idx = k * 67 + (bucket - 33); }
  let p = poolIndexes(role);
  if (p.length === 0) p = poolIndexes('counsellor');
  return users[p[idx % p.length]];
}

// ---------------- Scenarios and reporting ----------------
function durMs(s) {
  const m = /^(\d+)(s|m)$/.exec(s);
  if (!m) throw new Error('Bad duration: ' + s);
  return parseInt(m[1], 10) * (m[2] === 'm' ? 60000 : 1000);
}
const CLIMB_MS = durMs(CLIMB);
const HOLD_MS = durMs(STEP_HOLD);
const MEASURE_MS = Math.min(60000, HOLD_MS); // the last minute of each hold is the "steady" window

const stages = [];
LEVELS.forEach(function (n) {
  stages.push({ duration: CLIMB, target: n });
  stages.push({ duration: STEP_HOLD, target: n });
});
stages.push({ duration: '30s', target: 0 });

const endpointNames = [
  'Login', 'Refresh', 'AssignedCount', 'StatusCounts', 'FollowUpList', 'KpiSummary', 'LeadList', 'LeadListUnassigned',
  'LeadProfile', 'LeadTimeline', 'LeadHistory', 'NotificationList', 'UnreadCount',
  'CreateLead', 'CreateFollowUp', 'RescheduleFollowUp', 'MarkFollowUpDone', 'UpdateLeadStatus', 'UpdateLead',
  'MatchingCounsellors', 'ReferLead',
];

const thresholds = { http_req_duration: ['p(95)<10000'] };
thresholds.http_req_failed = ABORT_RATE < 1
  ? [{ threshold: 'rate<' + ABORT_RATE, abortOnFail: true, delayAbortEval: '1m' }]
  : ['rate>=0'];

// A threshold on a tagged submetric makes k6 list it in the summary, which the runner turns into CSV.
function addReporting(tag) {
  thresholds['http_req_duration{' + tag + '}'] = ['max>=0'];
  thresholds['http_req_failed{' + tag + '}'] = ['rate>=0'];
  thresholds['http_reqs{' + tag + '}'] = ['count>=0'];
}
endpointNames.forEach(function (n) { addReporting('name:' + n); thresholds['lt_rejected_4xx{name:' + n + '}'] = ['count>=0']; });
ROLES.forEach(function (r) { addReporting('role:' + r); });
LEVELS.forEach(function (n, i) { addReporting('lvl:L' + (i + 1) + '_' + n); });

export const options = {
  setupTimeout: '3m',
  scenarios: {
    mobile_users:
      PROFILE === 'load'
        ? { executor: 'ramping-vus', exec: 'flow', startVUs: 1, stages: stages, gracefulRampDown: '30s' }
        : { executor: 'per-vu-iterations', exec: 'tour', vus: 3, iterations: 1, maxDuration: '10m' },
  },
  thresholds: thresholds,
};

// ---------------- Master data (loaded once) ----------------
// Fallback ids come from requests copied out of the CRM; setup replaces them with live lookups when it can.
// Programs/courses are NOT here: each user loads their own after login.
const FALLBACK = {
  subs: { 72: 250, 73: 255, 74: 257, 75: 250 },
  channelSources: [[62, 269], [61, 268]],
  uniqueSource: 450,
  enquiredFor: 223,
  gender: 26,
  geo: [
    { stateId: 236, districtId: 5120, talukaId: 46610, cityId: 32451 },
    { stateId: 227, districtId: 4922, talukaId: 44817, cityId: 31065 },
  ],
  admissionTypeId: 232,
  admissionCategoryIds: [221, 222, 223],
};

function dataList(res) {
  try {
    const b = res.json();
    const d = b && b.data !== undefined ? b.data : b;
    return Array.isArray(d) ? d : [];
  } catch (e) {
    return [];
  }
}

export function setup() {
  const info = { runId: __ENV.RUN_ID || String(Math.floor(Date.now() / 60000) % 100000), master: FALLBACK };
  const admins = poolIndexes('admin');
  if (admins.length === 0) { console.warn('setup: no admin login; using fallback ids'); return info; }
  const u = users[admins[0]];
  const lr = http.post(AUTH_URL + '/api/Auth/login', JSON.stringify({ username: u.username, password: u.password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'Setup' }, timeout: '30s' });
  let token = null;
  try { token = lr.json('data.accessToken'); } catch (e) { /* handled below */ }
  if (!token) { console.warn('setup login failed (status ' + lr.status + '); using fallback ids'); return info; }
  const h = { headers: { Authorization: 'Bearer ' + token, 'X-Client': 'mobile' }, tags: { name: 'Setup' }, timeout: '30s' };
  const m = JSON.parse(JSON.stringify(FALLBACK));

  [72, 73, 74, 75].forEach(function (sid) {
    const a = dataList(http.get(LEAD_URL + '/api/Dropdown/lookup/SubStatus?parentId=' + sid, h));
    if (a.length) m.subs[sid] = a[0].id;
  });

  const pairs = [];
  dataList(http.get(LEAD_URL + '/api/Dropdown/Channel', h)).slice(0, 4).forEach(function (c) {
    const s = dataList(http.get(LEAD_URL + '/api/Dropdown/lookup/Source?parentId=' + c.id, h));
    if (s.length) pairs.push([c.id, s[0].id]);
  });
  if (pairs.length) m.channelSources = pairs;

  info.master = m;
  return info;
}

// ---------------- Per-VU state ----------------
let T0 = 0;
let M = FALLBACK;
let RUN = '0';
let S = null; // session: user, role, tokens, own programs, own leads, own follow-ups
let loggedRejections = 0;

function boot(data) {
  // time levels from the start of the load, not from the start of setup
  if (T0 === 0) { T0 = exec.scenario.startTime; M = data.master; RUN = data.runId; }
}

function lvlTag() {
  const per = CLIMB_MS + HOLD_MS;
  const el = Date.now() - T0;
  const i = Math.floor(el / per);
  if (el < 0 || i >= LEVELS.length) return 'other';
  if (el - i * per >= per - MEASURE_MS) return 'L' + (i + 1) + '_' + LEVELS[i];
  return 'other';
}

function parseExp(s) {
  const t = Date.parse(String(s || '').replace(/(\.\d{3})\d+/, '$1'));
  return isNaN(t) ? Date.now() + 10 * 60000 : t;
}

function classify(res, name, tags) {
  const s = res.status;
  if (s === 0) {
    if (res.error_code === 1050) cTimeout.add(1, tags); else cConn.add(1, tags);
    if (LOG_ERRORS || PROFILE === 'smoke') console.warn(name + ': no response (' + res.error_code + ') ' + res.error);
  } else if (s >= 500) {
    c5xx.add(1, tags);
    noteRejected(res, name, 'HTTP ' + s);
  } else if (s === 401) {
    // 401 is handled by the caller (refresh, retry once); counted there if it persists
  } else if (s >= 400) {
    cRejected.add(1, tags);
    noteRejected(res, name, 'HTTP ' + s);
  }
}


  let logged5xx = 0;
function noteRejected(res, name, what) {
  const is5xx = what.indexOf('HTTP 5') === 0;
  const show = PROFILE === 'smoke' || (is5xx && logged5xx < 5) || (LOG_ERRORS && loggedRejections < 3);
  if (!show) return;
  if (is5xx) logged5xx++; else loggedRejections++;
  const rq = res.request || {};
  console.warn(new Date().toISOString() + ' [' + (S ? S.role + ' ' + S.user.username : 'setup') + '] ' + name + ' -> ' + what + ' ' + (rq.method || '') + ' ' + (rq.url || '') +
    (rq.body ? ' BODY ' + String(rq.body).slice(0, 700) : '') + ' RESPONSE ' + String(res.body).slice(0, 300));
}

function params(name, json) {
  const h = { Authorization: 'Bearer ' + S.token, 'X-Client': 'mobile' };
  if (json) h['Content-Type'] = 'application/json';
  return { headers: h, timeout: REQ_TIMEOUT, tags: { name: name, role: S.role, lvl: lvlTag() } };
}

function authTokens(data) {
  S.token = data.accessToken;
  S.refresh = data.refreshToken;
  S.exp = parseExp(data.accessTokenExpiry);
}

function doLogin() {
  const user = S.user;
  const tags = { name: 'Login', role: user.role, lvl: lvlTag() };
  const res = http.post(AUTH_URL + '/api/Auth/login', JSON.stringify({ username: user.username, password: user.password }),
    { headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' }, timeout: REQ_TIMEOUT, tags: tags });
  classify(res, 'Login', tags);
  const ok = check(res, { 'login 200': function (r) { return r.status === 200; } });
  if (!ok) return false;
  let d;
  try { d = res.json('data'); } catch (e) { return false; }
  if (!d || !d.accessToken) return false;
  authTokens(d);
  S.loginId = d.loginId;
  S.pipelineId = d.defaultPipelineId;
  const sr = String((d.systemRoles && d.systemRoles[0]) || (d.roles && d.roles[0]) || '').toUpperCase();
  S.role = sr === 'ADMIN' ? 'admin' : sr === 'REPORTINGMANAGER' ? 'rm' : sr === 'COUNSELLOR' ? 'counsellor' : user.role;
  return true;
}

function doRefresh() {
  const tags = { name: 'Refresh', role: S.role, lvl: lvlTag() };
  const res = http.post(AUTH_URL + '/api/Auth/refresh-token', JSON.stringify({ refreshToken: S.refresh }),
    { headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' }, timeout: REQ_TIMEOUT, tags: tags });
  classify(res, 'Refresh', tags);
  if (res.status === 200) {
    try {
      const d = res.json('data');
      if (d && d.accessToken) { authTokens(d); return true; }
    } catch (e) { /* fall through to login */ }
  }
  return doLogin();
}

function ensureToken() {
  // refresh 2 minutes before expiry, but never more than once a minute
  if (Date.now() > S.exp - 120000 && Date.now() - S.lastRefresh > 60000) {
    S.lastRefresh = Date.now();
    return doRefresh();
  }
  return true;
}

// One request. A 401 triggers one refresh and one retry.
function api(method, base, path, body, name) {
  const send = function () {
    const p = params(name, body !== null && body !== undefined);
    return http.request(method, base + path, body === null || body === undefined ? null : JSON.stringify(body), p);
  };
  let res = send();
  if (res.status === 401) {
    S.lastRefresh = Date.now();
    if (doRefresh()) res = send();
    if (res.status === 401) c401.add(1, { name: name });
  }
  classify(res, name, { name: name });
  return res;
}

function get(path, name) { return api('GET', LEAD_URL, path, null, name); }

function logical(res, name) {
  try {
    if (res.status >= 200 && res.status < 300 && res.json('success') === false) {
      cLogical.add(1, { name: name });
      noteRejected(res, name, 'success=false');
      return false;
    }
  } catch (e) { /* not json */ }
  return res.status >= 200 && res.status < 300;
}

function safe(res, path) {
  try { return res.json(path); } catch (e) { return null; }
}

// ---------------- Small helpers ----------------
function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function pad(n, w) { let s = String(n); while (s.length < w) s = '0' + s; return s; }
function think() { sleep((1 + Math.random() * 2) * THINK_SCALE); }
function ymd(d) { return d.toISOString().slice(0, 10); }
function dayPlus(n) { return new Date(Date.now() + n * 86400000); }

function nextLead() {
  S.seq = (S.seq + 1) % 1000;
  const no = __VU * 1000 + S.seq;
  const need = 10 - PHONE_PREFIX.length;
  const tail9 = pad(parseInt(RUN, 10) % 1000, 3) + pad(__VU % 10000, 4) + pad(S.seq % 100, 2);
  // the backend requires the name to end with a letter, so digits become letters
  const code = pad(no, 6).replace(/\d/g, function (d) { return 'abcdefghij'[d]; });
  return { name: TAG_NAME + ' ' + code, mobile: (PHONE_PREFIX + tail9.slice(9 - need)).slice(0, 10) };
}

function leadIdsFrom(res) {
  try {
    const rows = res.json('data.data') || [];
    return rows.map(function (l) { return l.id; }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function anyLeadId() {
  const pool = (S.own.length && Math.random() < 0.5) ? S.own : (S.seen.length ? S.seen : S.own);
  return pool.length ? rnd(pool) : null;
}

// Each user may be mapped to different programs, so every user loads their own.
function loadOwnPrograms() {
  const pc = [];
  dataList(get('/api/Dropdown/Program', 'Setup')).slice(0, 3).forEach(function (p) {
    const c = dataList(get('/api/Dropdown/lookup/Course?parentId=' + p.id, 'Setup'));
    if (c.length) pc.push([p.id, c[0].id]);
  });
  S.progCourses = pc;
  if (!pc.length) console.warn('NO PROGRAMS for ' + S.user.username);

  const pairs = [];
  dataList(get('/api/Dropdown/Channel', 'Setup')).slice(0, 2).forEach(function (c) {
    const src = dataList(get('/api/Dropdown/lookup/Source?parentId=' + c.id, 'Setup'));
    if (src.length) pairs.push([c.id, src[0].id]);
  });
  S.channelSources = pairs;
  if (!pairs.length) console.warn('NO CHANNELS for ' + S.user.username);

  loadOwnStatuses();
}

// Status ids differ by pipeline. Pipeline 9 uses 72-75; other pipelines are read from the user's status counts.
function loadOwnStatuses() {
  let ids = [72, 73, 74, 75];
  if (S.pipelineId !== 9) {
    const scope = isStaffView() ? '&IsAdmin=true' : '&AssignedTo=' + S.loginId + '&AssignmentStatus=Assigned';
    const rows = dataList(get('/api/Leads/GetLeadStatusCounts/status-counts?UserId=' + S.loginId + '&PageNumber=1&PageSize=100' + scope, 'Setup'));
    ids = rows.filter(function (r) {
      return r.statusId && [72, 73, 74, 75, 76].indexOf(r.statusId) === -1 && !/admit|clos|lost|reject|not |drop|junk|invalid/i.test(r.status);
    }).map(function (r) { return r.statusId; });
    if (!ids.length && S.pipelineId === 8) ids = [67]; // "New" in pipeline 8
    if (!ids.length) console.warn('NO STATUS for ' + S.user.username + ' (pipeline ' + S.pipelineId + ')');
  }
  S.statusIds = ids;
  S.newStatus = ids.indexOf(74) !== -1 ? 74 : ids[0];
  S.subs = {};
  ids.forEach(function (sid) {
    const a = dataList(get('/api/Dropdown/lookup/SubStatus?parentId=' + sid, 'Setup'));
    S.subs[sid] = a.length ? a[0].id : null;
  });
}

// ---------------- Actions ----------------
function isStaffView() { return S.role !== 'counsellor'; }

function actHome() {
  const uid = 'UserId=' + S.loginId;
  const scope = isStaffView() ? '&IsAdmin=true' : '&AssignedTo=' + S.loginId + '&AssignmentStatus=Assigned';
  const reqs = [
    { n: 'AssignedCount', u: '/api/Leads/GetLeadsAssignedToUserCount/count?PageNumber=1&PageSize=1&' + uid + (isStaffView() ? '&IsAdmin=true' : '') },
    { n: 'StatusCounts', u: '/api/Leads/GetLeadStatusCounts/status-counts?' + uid + '&PageNumber=1&PageSize=100' + scope },
    { n: 'FollowUpList', u: '/api/LeadFollowUps?pageNumber=1&pageSize=100' },
  ];
  if (S.role === 'admin') {
    const y = new Date().getFullYear();
    reqs.push({ n: 'KpiSummary', u: '/api/Dashboard/kpi-summary?PipelineId=' + (S.pipelineId || 9) + '&FromCreationDate=' + y + '-01-01&ToCreationDate=' + ymd(new Date()) });
  }
  // the app fires these together
  const out = http.batch(reqs.map(function (r) {
    return { method: 'GET', url: LEAD_URL + r.u, params: params(r.n, false) };
  }));
  out.forEach(function (res, i) {
    if (res.status === 401) { get(reqs[i].u, reqs[i].n); return; } // refresh and retry
    classify(res, reqs[i].n, { name: reqs[i].n });
  });
}

function actList(unassigned) {
  const r = Math.random();
  let q = 'PageNumber=' + (r < 0.7 ? 1 : 2) + '&PageSize=50&UserId=' + S.loginId + (isStaffView() ? '&IsAdmin=true' : '');
  if (unassigned) q += '&AssignmentStatus=Unassigned';
  else if (r >= 0.6 && r < 0.8) q += '&StatusIds=' + rnd(S.statusIds && S.statusIds.length ? S.statusIds : [72, 73, 74, 75]);
  else if (r >= 0.8 && r < 0.9) q += '&Search=LoadTest';
  else if (r >= 0.9) q += '&FromCreationDate=' + ymd(dayPlus(-60)) + '&ToCreationDate=' + ymd(new Date());
  const res = get('/api/Leads/GetLeadsAssignedToUser?' + q, unassigned ? 'LeadListUnassigned' : 'LeadList');
  const ids = leadIdsFrom(res);
  if (ids.length) S.seen = ids;
}

function actDetail() {
  const id = anyLeadId();
  if (!id) return;
  get('/api/Leads/GetLeadById/' + id, 'LeadProfile');
  if (Math.random() < 0.5) {
    get('/api/Leads/GetTimeline/GetTimeline/' + id, 'LeadTimeline');
    get('/api/Leads/GetLeadHistory/' + id, 'LeadHistory');
  }
}

function actFollowUps() { get('/api/LeadFollowUps?pageNumber=1&pageSize=100', 'FollowUpList'); }

function actNotifs() {
  get('/api/notifications?page=1&pageSize=20', 'NotificationList');
  get('/api/notifications/unread-count', 'UnreadCount');
}

function leadBody(full) {
  const n = nextLead();
  const cs = rnd(S.channelSources);
  const pc = rnd(S.progCourses);
  const geo = rnd(M.geo || FALLBACK.geo);
  const journey = {
    channelId: cs[0], sourceIds: [cs[1]],
    leadStatusMasterId: S.newStatus, statusId: S.newStatus, subStatusId: S.subs[S.newStatus],
    leadOwnerId: S.loginId, sendEmail: false, sendSms: false,
    notes: TAG_NAME + ' run ' + RUN, uniqueSourceId: null, enquiredForId: null,
    campaignId: CAMPAIGN_ID, nextActionAt: null,
  };
  const academic = {
    tenthPercentage: null, twelthPercentage: null, diplomaPercentage: null, graduationPercentage: null,
    hscPcmTotal: null, hscPmsTotal: null, jeeScore: null, cetPcmScore: null, diplomaStreamId: null,
    entranceExamId: null, entranceExamPercentile: null, lastInstitute: '', comment: '', jeeAttemptStatus: null,
  };
  if (full) { academic.tenthPercentage = 70 + Math.floor(Math.random() * 25); academic.twelthPercentage = 65 + Math.floor(Math.random() * 30); academic.lastInstitute = 'Load Test School'; }
  return {
    studentName: n.name, studentMobile: n.mobile, parentMobile: '', email: full ? 'lt' + n.mobile + '@example.com' : '',
    stateId: full ? geo.stateId : null, districtId: full ? geo.districtId : null,
    talukaId: full ? geo.talukaId : null, cityId: full ? geo.cityId : null,
    casteId: null, gender: null,
    remarks: TAG_NAME, academic: academic,
    preferences: [{ preferenceId: null, programId: pc[0], courseIds: [pc[1]], admissionTypeId: null, admissionCategoryId: null, admissionCategoryIds: [] }],
    leadJourney: journey, leadDocuments: [], submittedDocumentTypeIds: [],
  };
}

let firstCreateLogged = false;
function actCreate(full) {
  if (!S.progCourses.length || !S.channelSources.length) loadOwnPrograms();
  if (!S.progCourses.length || !S.channelSources.length) return null;
  const res = api('POST', LEAD_URL, '/api/Leads/Create', leadBody(full), 'CreateLead');
  if (!firstCreateLogged && (PROFILE === 'smoke')) { firstCreateLogged = true; console.log('CREATE LEAD response ' + res.status + ': ' + String(res.body).slice(0, 300)); }
  if (logical(res, 'CreateLead')) {
    const id = safe(res, 'data.leadId');
    if (id) { S.own.push(id); cCreated.add(1); if (S.own.length > 40) S.own.shift(); return id; }
  }
  return null;
}

function actAddFollowUp() {
  const id = S.own.length ? rnd(S.own) : null;
  if (!id) return;
  const body = {
    leadId: id, communicationTypeId: FOLLOWUP_COMM_TYPE, scheduledDate: ymd(dayPlus(1 + Math.floor(Math.random() * 6))),
    scheduledTime: pad(9 + Math.floor(Math.random() * 9), 2) + ':' + pad(Math.floor(Math.random() * 60), 2) + ':00', assignedTo: S.loginId, remark: TAG_NAME,
  };
  const res = api('POST', LEAD_URL, '/api/LeadFollowUps/createfollowup', body, 'CreateFollowUp');
  if (logical(res, 'CreateFollowUp')) {
    const fid = safe(res, 'data.followUpId');
    if (fid) { S.fus.push(fid); if (S.fus.length > 40) S.fus.shift(); }
  }
}

function actFollowUpChange() {
  if (S.fus.length === 0) { actAddFollowUp(); return; }
  if (Math.random() < 0.5) {
    const fid = rnd(S.fus);
    const res = api('PUT', LEAD_URL, '/api/LeadFollowUps/bulk/reschedule',
      { followUpIds: [fid], nextActionDate: dayPlus(2 + Math.floor(Math.random() * 5)).toISOString(), reason: TAG_NAME }, 'RescheduleFollowUp');
    logical(res, 'RescheduleFollowUp');
  } else {
    const fid = S.fus.pop();
    const res = api('PUT', LEAD_URL, '/api/LeadFollowUps/' + fid + '/mark-as-done', { remark: TAG_NAME }, 'MarkFollowUpDone');
    logical(res, 'MarkFollowUpDone');
  }
}

function actStatus() {
  const id = S.own.length ? rnd(S.own) : null;
  if (!id) return;
  if (!S.statusIds.length) return;
  const st = rnd(S.statusIds); // never Admitted or a closing status
  const body = {
    leadId: id, leadStatusId: st, subStatusId: S.subs[st], changedBy: S.loginId,
    nextActionAt: dayPlus(2).toISOString(), remarks: TAG_NAME,
  };
  logical(api('PUT', LEAD_URL, '/api/Leads/UpdateLeadStatus', body, 'UpdateLeadStatus'), 'UpdateLeadStatus');
}

function actEdit() {
  const id = S.own.length ? rnd(S.own) : null;
  if (!id) return;
  const g = get('/api/Leads/GetLeadById/' + id, 'LeadProfile');
  const d = safe(g, 'data');
  if (!d) return;
  const j = d.leadJourney || {};
  const admin = S.role === 'admin';
  const geo = rnd(M.geo || FALLBACK.geo);
  const basic = {
    studentName: d.studentName, studentMobile: d.studentMobile, parentMobile: d.parentMobile || '', email: d.email || '',
    stateId: d.stateId, districtId: d.districtId, talukaId: d.talukaId, cityId: d.cityId,
    gender: d.genderId, casteId: d.casteId, remarks: d.remarks || '',
  };
  // counsellor and rm only fill empty places; admin may also change filled ones
  if (!basic.email) basic.email = 'lt' + d.studentMobile + '@example.com';
  if (!basic.remarks) basic.remarks = TAG_NAME + ' (edited)';
  if (!basic.stateId) { basic.stateId = geo.stateId; basic.districtId = geo.districtId; basic.talukaId = geo.talukaId; basic.cityId = geo.cityId; }
  if (admin) basic.remarks = TAG_NAME + ' edited by admin ' + __ITER;
  const body = {
    id: id, submitDraft: false,
    academic: d.academic || {},
    leadBasic: basic,
    leadJourney: {
      channelId: j.channelId, sourceIds: j.sourceIds || [], leadStatusMasterId: j.leadStatusMasterId, statusId: j.leadStatusMasterId,
      subStatusId: j.subStatusId, leadOwnerId: j.leadOwnerId || S.loginId, sendEmail: false, sendSms: false,
      notes: admin ? TAG_NAME + ' notes ' + __ITER : (j.notes || ''), uniqueSourceId: j.uniqueSourceId, enquiredForId: j.enquiredForId,
      nextActionAt: j.nextActionAt || null, campaignId: CAMPAIGN_ID,
    },
    preferences: (d.preferences || []).map(function (p) {
      return { preferenceId: p.preferenceId, programId: p.programId, courseIds: p.courseIds || [], admissionTypeId: p.admissionTypeId, admissionCategoryId: (p.admissionCategoryIds || [])[0] || null, admissionCategoryIds: p.admissionCategoryIds || [] };
    }),
    leadDocuments: [], submittedDocumentTypeIds: [],
  };
  logical(api('PUT', LEAD_URL, '/api/Leads/UpdateLead/' + id, body, 'UpdateLead'), 'UpdateLead');
}

// Admin only. Targets are fixed test logins (REASSIGN_TARGETS), never real staff.
function actReassign() {
  if (S.own.length === 0 || REASSIGN_TARGETS.length === 0) return;
  const idx = Math.floor(Math.random() * S.own.length);
  const id = S.own[idx];
  api('POST', LEAD_URL, '/api/Counselor/matching-counsellors', { leadIds: [id] }, 'MatchingCounsellors');
  const target = rnd(REASSIGN_TARGETS);
  if (target === S.loginId) return;
  const res = api('POST', LEAD_URL, '/api/Leads/ReferLead',
    { leadId: String(id), leadOwnerId: target, previousLeadOwnerId: S.loginId, comment: TAG_NAME }, 'ReferLead');
  if (logical(res, 'ReferLead')) S.own.splice(idx, 1);
}

// ---------------- Action mix ----------------
const WRITE_ACTS = { create: 1, addFollowUp: 1, followUpChange: 1, status: 1, edit: 1, reassign: 1 };
const MIX_STAFF = [['home', 30], ['list', 25], ['detail', 10], ['followups', 10], ['notifs', 5], ['create', 8], ['addFollowUp', 5], ['followUpChange', 4], ['status', 3], ['edit', 2]];
const MIX_ADMIN = [['home', 20], ['list', 20], ['unassigned', 10], ['detail', 10], ['followups', 5], ['notifs', 5], ['create', 5], ['addFollowUp', 3], ['followUpChange', 3], ['status', 3], ['edit', 9], ['reassign', 10]];

function chooseAction() {
  let mix = S.role === 'admin' ? MIX_ADMIN : MIX_STAFF;
  if (!ENABLE_WRITES) mix = mix.filter(function (m) { return !WRITE_ACTS[m[0]]; });
  let total = 0;
  mix.forEach(function (m) { total += m[1]; });
  let r = Math.random() * total;
  for (let i = 0; i < mix.length; i++) { r -= mix[i][1]; if (r <= 0) return mix[i][0]; }
  return 'home';
}

function runAction(a) {
  switch (a) {
    case 'home': return actHome();
    case 'list': return actList(false);
    case 'unassigned': return actList(true);
    case 'detail': return actDetail();
    case 'followups': return actFollowUps();
    case 'notifs': return actNotifs();
    case 'create': return actCreate(Math.random() < 0.5);
    case 'addFollowUp': return actAddFollowUp();
    case 'followUpChange': return actFollowUpChange();
    case 'status': return actStatus();
    case 'edit': return actEdit();
    case 'reassign': return actReassign();
    default: return actHome();
  }
}

// ---------------- Entry points ----------------
function startSession() {
  if (S) return true;
  S = { user: userForVu(__VU), role: null, token: null, refresh: null, exp: 0, loginId: null, pipelineId: 9, seq: 0, own: [], fus: [], seen: [], progCourses: [], channelSources: [], subs: {}, statusIds: [], newStatus: null, seeded: false, lastRefresh: 0 };
  S.role = S.user.role;
  sleep(Math.random() * 3); // spread the logins of a new batch of users
  if (!doLogin()) { S = null; return false; }
  if (ENABLE_WRITES) loadOwnPrograms();
  return true;
}

function seed() {
  S.seeded = true;
  if (!ENABLE_WRITES) return;
  for (let i = 0; i < SEED_LEADS; i++) actCreate(i % 2 === 0);
}

export function flow(data) {
  boot(data);
  if (!startSession()) { sleep(5); return; }
  if (!ensureToken()) { sleep(5); return; }
  if (!S.seeded) seed();
  runAction(chooseAction());
  think();
}

export function tour(data) {
  boot(data);
  if (!startSession()) return;
  seed();
  const acts = ['home', 'list', 'detail', 'followups', 'notifs'];
  if (S.role === 'admin') acts.push('unassigned');
  if (ENABLE_WRITES) {
    acts.push('create', 'addFollowUp', 'followUpChange', 'followUpChange', 'status', 'edit');
    if (S.role === 'admin') acts.push('reassign');
  }
  acts.forEach(function (a) {
    ensureToken();
    console.log('[' + S.role + '] ' + a);
    runAction(a);
    sleep(0.5);
  });
}
