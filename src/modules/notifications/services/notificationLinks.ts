import { navigate } from '../../../navigation/navigationService';
import { logCrashlytics } from '../../../firebase/crashlytics';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { notificationInbox } from './notificationInbox';
import { remoteCallService } from '../../calling/services/remoteCallService';

/** Custom URL scheme registered in app.json ("scheme"). */
export const DEEP_LINK_SCHEME = 'leadnest';

export interface NormalizedNotificationPayload {
  notificationId?: string | null;
  type?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  leadId?: string | null;
  taskId?: string | null;
  employeeId?: string | null;
  followUpId?: string | null;
  link?: string | null;
  route?: string | null;
  action?: string | null;
  params?: Record<string, any>;
  messageId?: string | null;
  raw: Record<string, any>;
}

/**
 * Normalizes any string or numeric ID into a clean non-empty string.
 * Filters out "0", "null", "undefined", and whitespace.
 */
export const normalizeEntityId = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!str || str === '0' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined' || str.toLowerCase() === 'nan') {
    return null;
  }
  return str;
};

/**
 * Safely parses stringified JSON or returns null.
 */
const safeParseJson = (data: unknown): Record<string, any> | null => {
  if (typeof data !== 'string') return null;
  const trimmed = data.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return typeof parsed === 'object' && parsed !== null ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * Centralized notification payload parser and normalizer.
 * Handles FCM data payloads, Notifee notification data, nested JSON strings,
 * and varying backend property casing (camelCase, PascalCase, snake_case).
 */
export const normalizeNotificationPayload = (rawPayload: unknown): NormalizedNotificationPayload => {
  let sourceObj: Record<string, any> = {};

  if (typeof rawPayload === 'object' && rawPayload !== null) {
    sourceObj = { ...(rawPayload as Record<string, any>) };
  } else if (typeof rawPayload === 'string') {
    sourceObj = safeParseJson(rawPayload) || { rawString: rawPayload };
  }

  // Handle nested stringified payload (e.g. data: "{\"type\":\"lead_assigned\"}")
  if (typeof sourceObj.data === 'string') {
    const nestedData = safeParseJson(sourceObj.data);
    if (nestedData) {
      sourceObj = { ...sourceObj, ...nestedData };
    }
  } else if (typeof sourceObj.data === 'object' && sourceObj.data !== null) {
    sourceObj = { ...sourceObj, ...(sourceObj.data as Record<string, any>) };
  }

  if (typeof sourceObj.payload === 'string') {
    const nestedPayload = safeParseJson(sourceObj.payload);
    if (nestedPayload) {
      sourceObj = { ...sourceObj, ...nestedPayload };
    }
  }

  // 1. Notification ID
  const notificationId =
    normalizeEntityId(sourceObj.notificationId) ||
    normalizeEntityId(sourceObj.notification_id) ||
    normalizeEntityId(sourceObj.NotificationId) ||
    normalizeEntityId(sourceObj.id);

  // 2. Type / Event Code
  const rawType =
    sourceObj.type ||
    sourceObj.notification_type ||
    sourceObj.notificationType ||
    sourceObj.eventCode ||
    sourceObj.eventType ||
    sourceObj.actionType ||
    sourceObj.category;
  const type = typeof rawType === 'string' ? rawType.trim().toLowerCase() : null;

  // 3. Entity Type
  const rawEntityType =
    sourceObj.entityType ||
    sourceObj.entity_type ||
    sourceObj.EntityType ||
    sourceObj.module;
  const entityType = typeof rawEntityType === 'string' ? rawEntityType.trim().toLowerCase() : null;

  // 4. Primary Entity ID
  const rawEntityId =
    sourceObj.entityId ||
    sourceObj.entity_id ||
    sourceObj.EntityId ||
    sourceObj.relatedEntityId ||
    sourceObj.related_entity_id ||
    sourceObj.RelatedEntityId ||
    sourceObj.id;
  const entityId = normalizeEntityId(rawEntityId);

  // 5. Specific Lead ID
  const rawLeadId =
    sourceObj.leadId ||
    sourceObj.lead_id ||
    sourceObj.LeadId ||
    (entityType === 'lead' ? entityId : null);
  const leadId = normalizeEntityId(rawLeadId);

  // 6. Specific Task ID
  const rawTaskId =
    sourceObj.taskId ||
    sourceObj.task_id ||
    sourceObj.TaskId ||
    (entityType === 'task' ? entityId : null);
  const taskId = normalizeEntityId(rawTaskId);

  // 7. Specific Follow-up ID
  const rawFollowUpId =
    sourceObj.followUpId ||
    sourceObj.followup_id ||
    sourceObj.FollowUpId ||
    (entityType === 'followup' ? entityId : null);
  const followUpId = normalizeEntityId(rawFollowUpId);

  // 8. Specific Employee ID
  const rawEmployeeId =
    sourceObj.employeeId ||
    sourceObj.employee_id ||
    sourceObj.EmployeeId ||
    (entityType === 'employee' ? entityId : null);
  const employeeId = normalizeEntityId(rawEmployeeId);

  // 9. Deep link URI
  const rawLink = sourceObj.link || sourceObj.deepLink || sourceObj.deep_link || sourceObj.url;
  const link = typeof rawLink === 'string' ? rawLink.trim() : null;

  // 10. Route name
  const rawRoute = sourceObj.route || sourceObj.screen || sourceObj.targetScreen;
  const route = typeof rawRoute === 'string' ? rawRoute.trim() : null;

  // 11. Action name
  const rawAction = sourceObj.action || sourceObj.actionName;
  const action = typeof rawAction === 'string' ? rawAction.trim() : null;

  // 12. Message ID (from FCM or Notifee)
  const rawMessageId = sourceObj._messageId || sourceObj.messageId || sourceObj.fcmMessageId;
  const messageId = typeof rawMessageId === 'string' ? rawMessageId.trim() : null;

  // 13. Params
  let params: Record<string, any> | undefined = undefined;
  if (typeof sourceObj.params === 'object' && sourceObj.params !== null) {
    params = sourceObj.params;
  } else if (typeof sourceObj.params === 'string') {
    params = safeParseJson(sourceObj.params) || undefined;
  }

  return {
    notificationId,
    type,
    entityType,
    entityId,
    leadId,
    taskId,
    employeeId,
    followUpId,
    link,
    route,
    action,
    params,
    messageId,
    raw: sourceObj,
  };
};

/**
 * Deduplication manager using a stable notification identifier.
 * Prevents multiple listeners (FCM, Notifee, background, cold-start) from firing navigation more than once.
 */
const handledNotificationKeys = new Set<string>();
const MAX_HANDLED_KEYS = 150;

export const isDuplicateNotification = (payload: NormalizedNotificationPayload): boolean => {
  // Stable key priority:
  // 1. Explicit notification ID
  // 2. FCM Message ID
  // 3. Composite entity key: type:entityType:leadId:taskId:link
  let key: string | null = null;

  if (payload.notificationId) {
    key = `nid:${payload.notificationId}`;
  } else if (payload.messageId) {
    key = `mid:${payload.messageId}`;
  } else if (payload.link) {
    key = `link:${payload.link}`;
  } else {
    const composite = [
      payload.type || '',
      payload.entityType || '',
      payload.leadId || '',
      payload.taskId || '',
      payload.followUpId || '',
      payload.action || '',
    ].join(':');
    if (composite.replace(/:/g, '').length > 0) {
      key = `comp:${composite}`;
    }
  }

  if (!key) return false;

  if (handledNotificationKeys.has(key)) {
    return true;
  }

  handledNotificationKeys.add(key);
  if (handledNotificationKeys.size > MAX_HANDLED_KEYS) {
    const oldestKey = handledNotificationKeys.values().next().value;
    if (oldestKey) handledNotificationKeys.delete(oldestKey);
  }

  return false;
};

const safeDecodeUriComponent = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const parseQueryParams = (queryString: string | undefined): Record<string, string> => {
  if (!queryString) return {};
  const result: Record<string, string> = {};
  for (const pair of queryString.split('&')) {
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    const rawKey = eqIndex >= 0 ? pair.slice(0, eqIndex) : pair;
    const rawValue = eqIndex >= 0 ? pair.slice(eqIndex + 1) : '';
    const key = safeDecodeUriComponent(rawKey.replace(/\+/g, ' ')).trim().toLowerCase();
    const value = safeDecodeUriComponent(rawValue.replace(/\+/g, ' ')).trim();
    if (key) {
      result[key] = value;
    }
  }
  return result;
};

/**
 * Opens a leadnest:// link. Validates against allowed internal application routes.
 * Rejects arbitrary external web URLs for security.
 */
export const openDeepLink = (url: string | null | undefined): boolean => {
  if (!url || typeof url !== 'string') return false;

  const trimmedUrl = url.trim();

  // Security: reject external http/https URLs to prevent unintended redirection
  if (/^https?:\/\//i.test(trimmedUrl)) {
    console.warn('[DeepLink] Refusing to open external web URL as in-app route:', trimmedUrl);
    return false;
  }

  const match = trimmedUrl.match(/^([a-z][a-z0-9+.-]*):\/\/([^?#]*)(?:\?([^#]*))?/i);
  if (!match || match[1].toLowerCase() !== DEEP_LINK_SCHEME) {
    console.warn('[DeepLink] URL scheme does not match expected scheme:', trimmedUrl);
    return false;
  }

  const [section = '', id] = match[2]
    .split('/')
    .filter(Boolean)
    .map(part => safeDecodeUriComponent(part));
  const queryParams = parseQueryParams(match[3]);
  logCrashlytics(`[DeepLink] ${section}${id ? '/' + id : ''}`);
  void trackGoogleAnalyticsEvent('deep_link_opened', {
    section: section.toLowerCase() || 'home',
  });
  console.warn(`[DeepLink] Resolving section: "${section}", id: "${id || ''}"`);

  const cleanId = normalizeEntityId(id);

  switch (section.toLowerCase()) {
    case '':
      navigate('Dashboard');
      return true;

    case 'expo-development-client':
      return false;

    case 'lead':
    case 'leads': {
      const targetLeadId =
        cleanId ||
        normalizeEntityId(queryParams.leadid) ||
        normalizeEntityId(queryParams.id);
      if (targetLeadId) {
        const initialTab = queryParams.initialtab || queryParams.tab;
        navigate(
          'LeadDetails',
          initialTab ? { leadId: targetLeadId, initialTab } : { leadId: targetLeadId },
        );
      } else {
        navigate('Leads');
      }
      return true;
    }

    case 'follow-ups':
    case 'followups':
    case 'followup':
      navigate('FollowUps', { tab: queryParams.tab || 'today' });
      return true;

    case 'activities':
    case 'tasks':
    case 'task':
      navigate('Activities');
      return true;

    case 'calendar':
      navigate('CalendarScreen');
      return true;

    case 'alerts':
    case 'notifications':
    case 'inbox':
      navigate('Alerts');
      return true;

    case 'home':
    case 'dashboard':
      navigate('Dashboard');
      return true;

    case 'team':
      navigate('Team');
      return true;

    case 'reports':
    case 'report':
      navigate('Reports');
      return true;

    case 'profile':
    case 'employee':
    case 'counselor':
      navigate('Profile');
      return true;

    case 'settings':
      navigate('Settings');
      return true;

    case 'quick-lead':
      navigate('QuickLead');
      return true;

    case 'add-lead':
      navigate('AddLead');
      return true;

    default:
      console.warn('[DeepLink] Ignoring unknown section in leadnest URL:', trimmedUrl);
      return false;
  }
};

/**
 * Main entry point for tapping push notifications and CRM notification items.
 * Performs payload normalization, deduplication, and intelligent routing.
 */
export const handleNotificationNavigation = (rawPayload: unknown, source: string = 'push'): boolean => {
  const payload = normalizeNotificationPayload(rawPayload);
  const hasRoutingInfo = Boolean(
    payload.notificationId ||
    payload.type ||
    payload.entityType ||
    payload.leadId ||
    payload.taskId ||
    payload.followUpId ||
    payload.employeeId ||
    payload.link ||
    payload.route ||
    payload.action
  );
  if (!hasRoutingInfo) {
    console.warn(`[NotificationNavigation] Ignoring empty payload from source "${source}"`);
    return false;
  }

  console.warn(`[NotificationNavigation] Processing tap from source "${source}":`, {
    type: payload.type,
    entityType: payload.entityType,
    leadId: payload.leadId,
    taskId: payload.taskId,
    followUpId: payload.followUpId,
    notificationId: payload.notificationId,
    action: payload.action,
    link: payload.link,
  });

  // 1. Deduplication check
  if (isDuplicateNotification(payload)) {
    console.warn(`[NotificationNavigation] Ignored duplicate tap for notification:`, payload.notificationId || payload.messageId || payload.type);
    return false;
  }

  // 2. Mark notification read on the backend if notificationId exists
  if (payload.notificationId) {
    void notificationInbox.markReadFromPush(payload.notificationId);
  }

  // 3. Explicit In-App Action (e.g. RemoteCall, AddLead, overlay triggers)
  if (payload.action) {
    switch (payload.action) {
      case 'RemoteCall':
        void remoteCallService.handleNotificationTap(payload.raw);
        return true;

      case 'AddLead':
        navigate('AddLead', {
          phone: payload.raw.phone || '',
          name: payload.raw.name || '',
          email: payload.raw.email || '',
          programId: payload.raw.programId ? Number(payload.raw.programId) : undefined,
          courseId: payload.raw.courseId ? Number(payload.raw.courseId) : undefined,
        });
        return true;

      case 'LeadDetails':
        if (payload.leadId) {
          navigate('LeadDetails', {
            leadId: payload.leadId,
            initialTab: payload.raw.initialTab || 'details',
          });
          return true;
        }
        break;

      case 'EditLead':
        if (payload.leadId) {
          navigate('EditLead', { leadId: payload.leadId });
          return true;
        }
        break;

      case 'QuickLead':
        navigate('QuickLead');
        return true;

      case 'WhatsAppSend':
        if (payload.leadId) {
          navigate('WhatsAppSend', { leadId: payload.leadId });
          return true;
        }
        break;

      case 'SmsSend':
        if (payload.leadId) {
          navigate('SmsSend', {
            leadId: payload.leadId,
            leadMobile: payload.raw.leadMobile || '',
            leadName: payload.raw.leadName || '',
          });
          return true;
        }
        break;

      case 'Email':
        if (payload.leadId) {
          navigate('Email', {
            leadId: payload.leadId,
            leadEmail: payload.raw.leadEmail || '',
            leadName: payload.raw.leadName || '',
          });
          return true;
        }
        break;

      case 'Activities':
        navigate('Activities');
        return true;

      case 'CalendarScreen':
        navigate('CalendarScreen', payload.params);
        return true;

      default:
        break;
    }
  }

  // 4. Explicit deep-link URI (leadnest://...)
  if (payload.link && openDeepLink(payload.link)) {
    return true;
  }

  // 5. Explicit route name
  if (payload.route) {
    navigate(payload.route, payload.params);
    return true;
  }

  // 6. Entity & Type-based dynamic routing
  const typeStr = (payload.type || '').toLowerCase();
  const entityTypeStr = (payload.entityType || '').toLowerCase();

  // A. Follow-up notifications (follow_up, followup, reminder)
  if (
    entityTypeStr === 'followup' ||
    entityTypeStr === 'follow_up' ||
    typeStr.includes('followup') ||
    typeStr.includes('follow_up') ||
    typeStr.includes('reminder') ||
    payload.followUpId
  ) {
    if (payload.leadId) {
      console.warn(`[NotificationNavigation] Routing follow-up to LeadDetails timeline (leadId: ${payload.leadId})`);
      navigate('LeadDetails', { leadId: payload.leadId, initialTab: 'timeline' });
      return true;
    }
    console.warn('[NotificationNavigation] Routing to FollowUps tab');
    navigate('FollowUps', { tab: 'today', followUpId: payload.followUpId || undefined });
    return true;
  }

  // B. Task / Activity notifications (task_assigned, task_updated, task, activity)
  if (
    entityTypeStr === 'task' ||
    entityTypeStr === 'activity' ||
    typeStr.includes('task') ||
    typeStr.includes('activity') ||
    payload.taskId
  ) {
    if (payload.leadId) {
      console.warn(`[NotificationNavigation] Task linked to lead; routing to LeadDetails (leadId: ${payload.leadId})`);
      navigate('LeadDetails', { leadId: payload.leadId });
      return true;
    }
    console.warn('[NotificationNavigation] Routing to Activities tab');
    navigate('Activities');
    return true;
  }

  // C. Lead notifications (lead_assigned, lead_updated, new_lead, or entityType='lead')
  if (
    entityTypeStr === 'lead' ||
    typeStr.includes('lead') ||
    payload.leadId
  ) {
    if (payload.leadId) {
      console.warn(`[NotificationNavigation] Routing to LeadDetails (leadId: ${payload.leadId})`);
      navigate('LeadDetails', { leadId: payload.leadId, initialTab: 'details' });
      return true;
    }
    console.warn('[NotificationNavigation] Lead notification has no leadId; routing to Leads tab');
    navigate('Leads');
    return true;
  }

  // D. Employee / Counselor profile notifications
  if (
    entityTypeStr === 'employee' ||
    typeStr.includes('employee') ||
    typeStr.includes('profile') ||
    payload.employeeId
  ) {
    console.warn('[NotificationNavigation] Routing to Profile tab');
    navigate('Profile');
    return true;
  }

  // E. Attendance / Presence notifications
  if (
    typeStr.includes('attendance') ||
    typeStr.includes('presence') ||
    typeStr.includes('checkin')
  ) {
    console.warn('[NotificationNavigation] Routing attendance/presence notification to Dashboard');
    navigate('Dashboard');
    return true;
  }

  // Unrecognized overlay actions should not redirect to the Alerts inbox.
  if (source === 'overlay_action') {
    console.warn('[NotificationNavigation] Ignoring unrecognized overlay action:', payload.action);
    return false;
  }

  // F. Fallback: General CRM notification or Alerts inbox
  console.warn('[NotificationNavigation] Fallback: routing to Alerts inbox tab');
  navigate('Alerts');
  return true;
};

/**
 * Backwards-compatibility wrapper for notifications screen taps.
 */
export const openNotificationTarget = (target: { entityType?: string | null; leadId?: number | string | null }): void => {
  handleNotificationNavigation(target, 'inbox_item');
};

/**
 * Backwards-compatibility wrapper for push notification taps.
 */
export const openPushTarget = (data: { link?: unknown; entityType?: unknown; leadId?: unknown }): void => {
  handleNotificationNavigation(data, 'push_target');
};
