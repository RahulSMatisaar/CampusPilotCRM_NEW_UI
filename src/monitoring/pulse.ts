// Matisaar Pulse telemetry for the mobile app; the counterpart of the web CRM's src/monitoring/pulse.js. Sends to the
// same endpoint (api/ingest/browser) with the user's own CRM token, so Pulse reads the user and tenant from the token:
//   - screen views ("pageview", path /app/<Screen>[/<id>]),
//   - one "activity" per minute with channel "mobile": touches (modals too, see TrackedModal), typing (keyboard open),
//     seconds in the foreground, seconds on a phone call
//     (so Pulse's team view shows "on call" while the user is in the dialer),
//   - errors (caught ones reported through reportError, uncaught and fatal ones),
//   - "action" for controls a screen marks with trackAction("lead.note.add") (same ids as the web's data-pulse).
// Nothing typed and no phone numbers are sent: only counts, screen names and ids.
//
// Where to send comes from LeadService (GET api/pulse/installation: installation id and Pulse address), so the app
// needs no setting of its own and stays off when the installation has monitoring off. Monitoring must never disturb
// the app: every failure here is swallowed.

import { AppState, Dimensions, Keyboard, Platform, type AppStateStatus } from 'react-native';
import type { MMKV } from 'react-native-mmkv';
import { randomUUID } from 'expo-crypto';
import appConfig from '../../app.json';
import { createEncryptedMMKV } from '../services/storage/encryptedMMKV';
import { isJwtSessionExpired } from '../services/cache/authSession';

type PulseEvent = {
  id: string;
  type: 'pageview' | 'error' | 'activity' | 'action';
  timestampUtc: string;
  sessionId: string;
  channel: 'mobile';
  path?: string | null;
  route?: string | null;
  title?: string | null;
  loadMs?: number | null;
  message?: string | null;
  stack?: string | null;
  source?: string | null;
  screenWidth?: number;
  element?: string;
  interactions?: number;
  visibleSeconds?: number;
  callSeconds?: number;
};

/** What LeadService says about Pulse: null when monitoring is off there. */
export type PulseInstallation = { installationId: string | null; collectorUrl: string | null } | null;

export type PulseHost = {
  getAccessToken: () => string | null | undefined;
  getLoginId: () => number | string | null | undefined;
  /** GET api/pulse/installation. Throws when it could not be asked (offline): asked again later. */
  fetchInstallation: () => Promise<PulseInstallation>;
  /** The phone's call state ('offhook' while on a call, 'idle' after it). */
  subscribePhoneState?: (callback: (state: string) => void) => () => void;
};

const FLUSH_INTERVAL_MS = 10_000;
const ACTIVITY_CHECK_MS = 15_000;
const MINUTE_MS = 60_000;
// A longer silence while not on a call means the app was frozen or the phone slept: skipped rather than counted.
const MAX_GAP_MS = 3 * MINUTE_MS;
// Minutes of one long call sent at most when the app could not run during it.
const MAX_CATCH_UP_MINUTES = 180;
// About 8 hours of activity minutes plus screens and errors, kept while offline or while the token is being renewed.
const MAX_QUEUE = 600;
const MAX_BATCH = 100;
const ERROR_REPEAT_WINDOW_MS = 30_000;
const MAX_ERRORS_PER_MINUTE = 10;
const INSTALLATION_RETRY_MS = 60_000;
const MONITORING_OFF_RECHECK_MS = 60 * MINUTE_MS;
const BUSY_BACKOFF_MS = 30_000;
const REFUSED_BACKOFF_MS = 5 * MINUTE_MS;
const STORE_ID = 'pulse-queue';
const STORE_KEY = 'pending';

const APP_VERSION: string = (appConfig as any)?.expo?.version ?? '0';
const APP_NAME: string = (appConfig as any)?.expo?.name ?? 'LeadNest';
const USER_AGENT = `${APP_NAME}/${APP_VERSION} (${Platform.OS} ${String(Platform.Version ?? '')}; mobile)`;

const newId = (): string => {
  try {
    return randomUUID();
  } catch {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }
};

const minuteStart = (t: number) => t - (t % MINUTE_MS);

// One session per app launch (the web uses one per tab).
const sessionId = newId();

let host: PulseHost | null = null;
let queue: PulseEvent[] = [];
// True while a copy of the queue is kept on the phone: it is then rewritten after every send, so it never holds
// events already sent (Pulse adds up activity minutes, so a resent minute would count twice).
let persisted = false;

// ---- Diagnostics: one line per change of state, so a tester can see why nothing arrives ----
// Release builds drop console.log (index.ts) but keep console.warn: adb logcat | grep "\[Pulse\]".
let status = 'starting';
let statusDetail: string | null = null;
let lastSentUtc: string | null = null;
const report = (next: string, detail: string | null = null) => {
  if (next === status && detail === statusDetail) return;
  status = next;
  statusDetail = detail;
  try {
    (__DEV__ ? console.log : console.warn)(`[Pulse] ${next}${detail ? `: ${detail}` : ''}`);
  } catch {
    // ignore
  }
};

/** Where monitoring stands, for a diagnostics screen or a debugger. */
export const getPulseStatus = () => ({
  status,
  detail: statusDetail,
  queued: queue.length,
  collector: installation ? installation.url : installation === null ? 'off' : 'unknown',
  installationId: installation?.id ?? null,
  lastSentUtc,
  sessionId,
});
// Whose events are queued: they are dropped, never sent with someone else's token, when another user signs in.
let queueOwner: string | null = null;
let flushing = false;
let pauseUntil = 0;

// undefined: not known yet; null: monitoring off.
let installation: { id: string | null; url: string } | null | undefined;
let installationCheckedAt = 0;
let installationRequest: Promise<void> | null = null;

let firstViewSent = false;
let currentScreen: string | null = null;
let currentPath: string | null = null;
let currentRoute: string | null = null;
let lastScreenKey: string | null = null;

let bucketStart = minuteStart(Date.now());
let bucketInteractions = 0;
let bucketForegroundMs = 0;
let bucketCallMs = 0;
let foregroundSince: number | null = AppState.currentState === 'active' ? Date.now() : null;
// Typing cannot be seen key by key: while the keyboard is open in the foreground, each check counts as one interaction.
let keyboardOpen = false;
let callSince: number | null = null;
let lastCheck = Date.now();

const recentErrors = new Map<string, number>();
let errorCount = 0;
let errorWindowStart = Date.now();

let storage: MMKV | null | undefined;
const queueStore = (): MMKV | null => {
  if (storage !== undefined) return storage;
  try {
    // Error messages can carry lead details: encrypted at rest like the other stores.
    storage = createEncryptedMMKV(STORE_ID);
  } catch {
    storage = null;
  }
  return storage;
};

const currentOwner = (): string | null => {
  try {
    const id = host?.getLoginId();
    return id != null && String(id) !== '' ? String(id) : null;
  } catch {
    return null;
  }
};

/** Drops what was queued for another user (or before sign-in). Before start nobody is known yet: kept, decided at start. */
const checkOwner = () => {
  if (!host) return;
  const owner = currentOwner();
  if (owner !== queueOwner) {
    queue = [];
    queueOwner = owner;
  }
};

const push = (type: PulseEvent['type'], fields: Partial<PulseEvent> = {}) => {
  try {
    checkOwner();
    queue.push({
      id: newId(),
      type,
      timestampUtc: new Date().toISOString(),
      sessionId,
      channel: 'mobile',
      screenWidth: Math.round(Dimensions.get('window').width),
      ...fields,
    });
    if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
  } catch {
    // Never let monitoring break the caller.
  }
};

/** Keeps the queue on the phone (going to the background, a fatal error), so it is sent on the next start. */
const persistQueue = () => {
  try {
    const store = queueStore();
    if (!store) return;
    if (queue.length === 0) {
      store.remove(STORE_KEY);
      persisted = false;
      return;
    }
    store.set(STORE_KEY, JSON.stringify({ owner: queueOwner, events: queue.slice(-MAX_QUEUE) }));
    persisted = true;
  } catch {
    // Not kept: lost if the app is closed.
  }
};

const restoreQueue = () => {
  try {
    const store = queueStore();
    const raw = store?.getString(STORE_KEY);
    if (!raw) return;
    store?.remove(STORE_KEY);
    persisted = false;
    const saved = JSON.parse(raw) as { owner: string | null; events: PulseEvent[] };
    checkOwner();
    // Only the same user's events; another user's are dropped.
    if (saved?.owner && saved.owner === queueOwner && Array.isArray(saved.events)) {
      queue = saved.events.concat(queue).slice(-MAX_QUEUE);
    }
  } catch {
    // Unreadable: dropped.
  }
};

// ---------------------------------------------------------------------------------------------------------------
// Activity minutes
// ---------------------------------------------------------------------------------------------------------------

const closeMinute = (start: number) => {
  if (bucketInteractions === 0 && bucketForegroundMs === 0 && bucketCallMs === 0) return;
  // Only signed in: Pulse needs the token to know whose minute it is.
  if (!host?.getAccessToken()) return;
  push('activity', {
    timestampUtc: new Date(start).toISOString(),
    interactions: Math.min(bucketInteractions, 10_000),
    visibleSeconds: Math.min(60, Math.round(bucketForegroundMs / 1000)),
    callSeconds: Math.min(60, Math.round(bucketCallMs / 1000)),
    title: currentScreen,
  });
};

const resetBucket = (now: number) => {
  bucketStart = minuteStart(now);
  bucketInteractions = 0;
  bucketForegroundMs = 0;
  bucketCallMs = 0;
};

/** Closes every finished minute into one 'activity' event. */
const rollActivity = (now: number) => {
  const gap = now - lastCheck;
  lastCheck = now;
  if (gap > MAX_GAP_MS && callSince == null) {
    // Frozen or asleep, not on a call: that time is neither in use nor away.
    if (Platform.OS === 'ios' && bucketStart < minuteStart(now)) {
      // On iOS, JS timers suspend in background; flush pre-suspension active data for the past minute before skipping the gap.
      closeMinute(bucketStart);
    }
    resetBucket(now);
    if (foregroundSince != null) foregroundSince = now;
    return;
  }
  // A call longer than the catch-up window (the app could not run): only its last minutes.
  const oldest = minuteStart(now) - MAX_CATCH_UP_MINUTES * MINUTE_MS;
  if (bucketStart < oldest) {
    resetBucket(oldest);
    if (callSince != null && callSince < oldest) callSince = oldest;
    if (foregroundSince != null && foregroundSince < oldest) foregroundSince = oldest;
  }
  while (now >= bucketStart + MINUTE_MS) {
    const end = bucketStart + MINUTE_MS;
    if (foregroundSince != null) {
      bucketForegroundMs += Math.max(0, end - Math.max(foregroundSince, bucketStart));
      foregroundSince = end;
    }
    if (callSince != null) {
      bucketCallMs += Math.max(0, end - Math.max(callSince, bucketStart));
      callSince = end;
    }
    closeMinute(bucketStart);
    resetBucket(end);
  }
};

/** A touch anywhere in the app (root view's onTouchStart). */
export const notePulseTouch = () => {
  try {
    const now = Date.now();
    rollActivity(now);
    bucketInteractions += 1;
  } catch {
    // ignore
  }
};

const onAppState = (next: AppStateStatus) => {
  const now = Date.now();
  rollActivity(now);
  if (next === 'active') {
    if (foregroundSince == null) foregroundSince = now;
  } else if (foregroundSince != null) {
    bucketForegroundMs += Math.max(0, now - Math.max(foregroundSince, bucketStart));
    foregroundSince = null;
  }
  if (Platform.OS === 'ios' && next === 'inactive' && (queue.length > 0 || persisted)) {
    persistQueue();
  }
  if (next === 'background') {
    if (Platform.OS === 'ios') {
      // Persist before flushing so an in-flight batch is not lost if iOS suspends or terminates the app mid-request.
      persistQueue();
      void flush();
    } else {
      void flush();
      persistQueue();
    }
  }
};

const onPhoneState = (state: string) => {
  const now = Date.now();
  rollActivity(now);
  if (state === 'offhook') {
    if (callSince == null) callSince = now;
  } else if (state === 'idle' && callSince != null) {
    bucketCallMs += Math.max(0, now - Math.max(callSince, bucketStart));
    callSince = null;
  }
};

// ---------------------------------------------------------------------------------------------------------------
// Screens, actions, errors
// ---------------------------------------------------------------------------------------------------------------

const ID_PARAMS = ['leadId', 'id', 'taskId', 'followUpId', 'campaignId', 'notificationId'];

/** "LeadDetails" -> "Lead details". */
const screenTitle = (name: string) => {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

/** Called on every navigation change with the focused screen's name and params. */
export const trackScreen = (name: string | undefined, params?: Record<string, unknown>) => {
  try {
    if (!name) return;
    const idParam = ID_PARAMS.find(p => params?.[p] != null && /^[\w-]{1,40}$/.test(String(params[p])));
    const id = idParam ? String(params![idParam]) : null;
    const key = `${name}|${id ?? ''}`;
    if (key === lastScreenKey) return;
    lastScreenKey = key;
    currentScreen = screenTitle(name);

    // The first screen of a launch carries the time since the JavaScript runtime started.
    let loadMs: number | null = null;
    if (!firstViewSent) {
      firstViewSent = true;
      const now = (globalThis as any).performance?.now?.();
      if (typeof now === 'number' && now > 0 && now < 600_000) loadMs = Math.round(now);
    }
    currentPath = id ? `/app/${name}/${id}` : `/app/${name}`;
    currentRoute = id ? `/app/${name}/:id` : `/app/${name}`;
    push('pageview', { path: currentPath, route: currentRoute, title: currentScreen, loadMs });
  } catch {
    // ignore
  }
};

/** A control the user used, by a stable id such as "lead.note.add" (the web's data-pulse ids where they match). */
export const trackAction = (element: string) => {
  if (!element) return;
  push('action', { element: element.slice(0, 100), title: currentScreen, path: currentPath, route: currentRoute });
};

/** A caught or uncaught error. context: where it happened (e.g. "[Notifications] Opening a tapped notification failed"). */
export const trackPulseError = (error: unknown, context?: string | null) => {
  try {
    const err = error instanceof Error ? error : null;
    const message = err?.message || (typeof error === 'string' ? error : String(error ?? ''));
    if (!message) return;
    const now = Date.now();
    if (now - errorWindowStart > MINUTE_MS) {
      errorWindowStart = now;
      errorCount = 0;
    }
    const source = context ? String(context).split('\n')[0] : null;
    const key = `${message}|${source ?? ''}`;
    if (now - (recentErrors.get(key) ?? 0) < ERROR_REPEAT_WINDOW_MS || errorCount >= MAX_ERRORS_PER_MINUTE) return;
    recentErrors.set(key, now);
    errorCount += 1;
    push('error', {
      message: message.slice(0, 1000),
      stack: err?.stack ? err.stack.slice(0, 8000) : null,
      source: source ? source.slice(0, 500) : null,
      title: currentScreen,
      path: currentPath,
      route: currentRoute,
    });
  } catch {
    // ignore
  }
};

let errorHandlerInstalled = false;

/**
 * Records uncaught JavaScript errors, then hands them to the previous handler (Crashlytics, React Native's own).
 * A fatal one is kept on the phone first, since the app is about to close, and sent on the next start.
 * Call once, as early as possible (index.ts).
 */
export const installPulseErrorHandler = () => {
  if (errorHandlerInstalled) return;
  const errorUtils = (globalThis as any).ErrorUtils;
  if (!errorUtils?.setGlobalHandler) return;
  errorHandlerInstalled = true;
  const previous = errorUtils.getGlobalHandler?.();
  errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    trackPulseError(error, isFatal ? 'Uncaught error (app closed)' : 'Uncaught error');
    if (isFatal) persistQueue();
    if (typeof previous === 'function') {
      return previous(error, isFatal);
    }
  });
};

// ---------------------------------------------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------------------------------------------

const isAllowedPulseCollectorUrl = (url: string): boolean => {
  if (Platform.OS !== 'ios') return true;
  if (/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(url)) return true;
  return __DEV__ && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
};

/** Asks LeadService where Pulse is (once per launch; again later while it is unknown or off). */
const refreshInstallation = () => {
  if (!host || installationRequest) return;
  if (Platform.OS === 'ios' && !host.getAccessToken()) return;
  const now = Date.now();
  if (installation === null && now - installationCheckedAt < MONITORING_OFF_RECHECK_MS) return;
  if (installation === undefined && now - installationCheckedAt < INSTALLATION_RETRY_MS) return;
  installationCheckedAt = now;
  installationRequest = host
    .fetchInstallation()
    .then(info => {
      const rawUrl = info?.collectorUrl?.trim();
      const allowedUrl = rawUrl && isAllowedPulseCollectorUrl(rawUrl) ? rawUrl : null;
      installation = allowedUrl ? { id: info?.installationId ?? null, url: allowedUrl.replace(/\/+$/, '') } : null;
      if (installation) report('ready', `sending to ${installation.url}${installation.id ? '' : ' (no installation id)'}`);
      else
        report('off', rawUrl && !allowedUrl
          ? 'CollectorUrl rejected on iOS (requires https://); asked again in an hour'
          : info
          ? 'LeadService has monitoring on but no EduMonitor:CollectorUrl (or an older build without it); asked again in an hour'
          : 'LeadService says monitoring is off (EduMonitor:Enabled false or no valid CollectorUrl); asked again in an hour');
    })
    .catch((error: any) => {
      // Offline or not signed in yet: asked again in a minute.
      const code = error?.response?.status;
      report('waiting', `could not ask LeadService (api/pulse/installation) for Pulse's address: ${code ? `HTTP ${code}` : error?.message ?? 'no answer'}; retrying in a minute`);
    })
    .finally(() => {
      installationRequest = null;
    });
};

export const flush = async () => {
  if (!host || flushing || Date.now() < pauseUntil) return;
  checkOwner();
  if (queue.length === 0) return;

  const token = host.getAccessToken();
  if (!token) {
    // Signed out: never sent later under the next user's token.
    queue = [];
    if (persisted) persistQueue();
    report('waiting', 'not signed in');
    return;
  }
  // The app renews the 15-minute token on its next call or when it comes back to the foreground: keep the events.
  if (isJwtSessionExpired(token)) {
    report('waiting', 'access token expired; sends once the app renews it');
    return;
  }

  if (installation === undefined || installation === null) {
    refreshInstallation();
    if (installation === null) {
      queue = []; // monitoring is off for this installation
      if (persisted) persistQueue();
    }
    return;
  }
  if (Date.now() - installationCheckedAt > MONITORING_OFF_RECHECK_MS) refreshInstallation();

  flushing = true;
  const batch = queue.splice(0, MAX_BATCH);
  try {
    const response = await fetch(`${installation.url}/api/ingest/browser`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'User-Agent': USER_AGENT,
        ...(installation.id ? { 'X-Pulse-Installation': installation.id } : {}),
      },
      body: JSON.stringify({ items: batch }),
    });
    if (response.ok) {
      lastSentUtc = new Date().toISOString();
      report('sending', `events accepted by ${installation.url}`);
    } else if (response.status === 503 || response.status === 429) {
      // Busy: kept for a later try.
      queue = batch.concat(queue).slice(-MAX_QUEUE);
      pauseUntil = Date.now() + BUSY_BACKOFF_MS;
      report('busy', `Pulse answered ${response.status}; retrying in 30 s`);
    } else if (response.status === 401 || response.status === 403) {
      // Pulse does not accept this installation's tokens (yet): not retried, and asked less often.
      pauseUntil = Date.now() + REFUSED_BACKOFF_MS;
      // Pulse says which check failed (no readable JWT secret, signature, issuer, audience...), never the secret.
      let reason = '';
      try {
        reason = (await response.text()).trim().slice(0, 300);
      } catch {
        // ignore
      }
      report('refused', `Pulse answered ${response.status} for installation ${installation.id ?? '(none sent)'}: ` +
        `${reason || "it does not accept this user's token (LeadService must have registered its JwtSettings)"}; retrying in 5 min`);
    } else {
      // Not retried (the batch is malformed or not accepted); say why.
      let body = '';
      try {
        body = (await response.text()).slice(0, 200);
      } catch {
        // ignore
      }
      report('rejected', `Pulse answered ${response.status}${body ? ` (${body})` : ''}; ${batch.length} event(s) dropped`);
    }
  } catch (error: any) {
    // Offline: kept for a later try.
    queue = batch.concat(queue).slice(-MAX_QUEUE);
    pauseUntil = Date.now() + BUSY_BACKOFF_MS;
    report('offline', `could not reach ${installation.url}: ${error?.message ?? 'network error'}; retrying in 30 s`);
  } finally {
    flushing = false;
    // The phone's copy follows the queue: sent events leave it, a batch put back stays in it.
    if (persisted) persistQueue();
  }
};

let started = false;

/** Starts sending (App.tsx, once). Events tracked before this are queued and sent once Pulse's address is known. */
export const startPulse = (pulseHost: PulseHost) => {
  if (started) return;
  started = true;
  host = pulseHost;
  if (Platform.OS === 'ios') {
    const now = Date.now();
    lastCheck = now;
    foregroundSince = AppState.currentState === 'active' ? now : null;
  }
  // Screens and errors from before start (the first screen usually) belong to whoever is signed in now.
  queueOwner = currentOwner();
  restoreQueue();
  report('starting', `session ${sessionId}, ${USER_AGENT}`);
  try {
    AppState.addEventListener('change', onAppState);
    if (Platform.OS !== 'ios') {
      pulseHost.subscribePhoneState?.(state => {
        try {
          onPhoneState(state);
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }
  try {
    Keyboard.addListener('keyboardDidShow', () => {
      keyboardOpen = true;
      notePulseTouch();
    });
    Keyboard.addListener('keyboardDidHide', () => {
      keyboardOpen = false;
    });
  } catch {
    // ignore
  }
  setInterval(() => {
    rollActivity(Date.now());
    if (keyboardOpen && AppState.currentState === 'active') bucketInteractions += 1;
  }, ACTIVITY_CHECK_MS);
  setInterval(() => void flush(), FLUSH_INTERVAL_MS);
  refreshInstallation();
};
