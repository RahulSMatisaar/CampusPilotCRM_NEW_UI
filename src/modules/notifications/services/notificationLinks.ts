import { navigate } from '../../../navigation/navigationService';
import { logCrashlytics } from '../../../firebase/crashlytics';

/** Custom URL scheme registered in app.json ("scheme"). */
export const DEEP_LINK_SCHEME = 'leadnest';

type NotificationTarget = {
  entityType?: string | null;
  leadId?: number | string | null;
};

const openTab = (screen: string) => {
  // Navigate directly to the tab name (Leads, Alerts, FollowUps, Dashboard) so BottomTabNavigator
  // switches tabs immediately even if Main and Home are already the focused screens.
  navigate(screen);
};

/**
 * Opens what a notification is about: its lead (lead and follow-up notifications), otherwise the Alerts tab.
 * Used for taps in the Alerts list and on push notifications ({ type: 'notification', entityType, leadId }).
 */
export const openNotificationTarget = ({ entityType, leadId }: NotificationTarget) => {
  const lead = leadId ? String(leadId) : '';
  if (lead && (entityType === 'lead' || entityType === 'followUp')) {
    navigate('LeadDetails', { leadId: lead });
    return;
  }
  openTab('Alerts');
};

/**
 * Opens a leadnest:// link. Returns false when the link isn't one the app knows.
 *
 *   leadnest://lead/123       lead details (also leads/123)
 *   leadnest://leads          Leads tab
 *   leadnest://follow-ups     Follow-ups tab
 *   leadnest://alerts         Alerts tab
 *   leadnest://home           Home tab
 */
export const openDeepLink = (url: string | null | undefined): boolean => {
  const match = url?.trim().match(/^([a-z][a-z0-9+.-]*):\/\/([^?#]*)/i);
  if (!match || match[1].toLowerCase() !== DEEP_LINK_SCHEME) return false;

  const [section = '', id] = match[2].split('/').filter(Boolean).map(part => decodeURIComponent(part));
  logCrashlytics(`[DeepLink] ${section}${id ? '/' + id : ''}`);

  switch (section.toLowerCase()) {
    case 'lead':
    case 'leads':
      if (id) navigate('LeadDetails', { leadId: id });
      else openTab('Leads');
      return true;
    case 'follow-ups':
    case 'followups':
      openTab('FollowUps');
      return true;
    case 'alerts':
    case 'notifications':
      openTab('Alerts');
      return true;
    case 'home':
      openTab('Dashboard');
      return true;
    default:
      console.warn('[DeepLink] Unknown link:', url);
      return false;
  }
};

/**
 * Opens a tapped CRM push. An explicit `link` (leadnest://...) wins, so the server can target any screen
 * without an app update; otherwise the entity fields decide.
 */
export const openPushTarget = (data: { link?: unknown; entityType?: unknown; leadId?: unknown }) => {
  if (typeof data.link === 'string' && openDeepLink(data.link)) return;
  openNotificationTarget({
    entityType: typeof data.entityType === 'string' ? data.entityType : null,
    leadId: typeof data.leadId === 'string' || typeof data.leadId === 'number' ? data.leadId : null,
  });
};
