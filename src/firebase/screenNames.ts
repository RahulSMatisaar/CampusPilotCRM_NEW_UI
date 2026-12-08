/**
 * Centralized mapping from internal React Navigation route names to
 * human-readable GA4 `screen_name` values.
 *
 * Keeps GA4 reports consistent and prevents internal route suffixes
 * (`LeadFilterScreen`, `FollowUps`, etc.) or container routes (`Main`, `Home`)
 * from appearing as top-level screens.
 */

const NAVIGATOR_CONTAINER_ROUTES = new Set<string>(['Main', 'Home']);

/** Exhaustive map of registered React Navigation route keys -> GA4 screen_name. */
export const GA_SCREEN_NAME_MAP: Readonly<Record<string, string>> = {
  // Bottom tabs & Home stack
  Dashboard: 'Dashboard',
  Leads: 'Leads',
  FollowUps: 'Follow-ups',
  Team: 'Team',
  Reports: 'Reports',
  Profile: 'Profile',
  Alerts: 'Alerts',
  Activities: 'Activities',

  // Authenticated stack screens
  LeadDetails: 'Lead Details',
  LeadFilterScreen: 'Lead Filters',
  EditLead: 'Edit Lead',
  AddLead: 'Add Lead',
  QuickLead: 'Quick Add Lead',
  CalendarScreen: 'Calendar',
  WhatsAppSend: 'WhatsApp Messaging',
  Email: 'Email',
  SmsSend: 'SMS Messaging',
  EmailPreview: 'Email Preview',

  // Unauthenticated / auth stack screens
  Splash: 'Splash',
  DialerGate: 'Dialer Permission',
  Intro: 'Introduction',
  Login: 'Login',
  Loading: 'Loading',
  ForgotPassword: 'Forgot Password',
  OtpVerification: 'OTP Verification',
  ResetPassword: 'Reset Password',
  Settings: 'Settings',
};

const ACRONYMS = new Set(['OTP', 'SMS', 'CRM', 'API', 'ID']);

/** Formats any unmapped future route name into consistent Title Case without trailing "Screen". */
const formatFallbackScreenName = (routeName: string): string => {
  const withoutSuffix = routeName.replace(/Screen$/i, '') || routeName;
  const spaced = withoutSuffix
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

  if (!spaced) return 'Unknown Screen';

  return spaced
    .split(/\s+/)
    .map(word => {
      const upper = word.toUpperCase();
      if (ACRONYMS.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
};

export interface GaScreenInfo {
  screenName: string;
  screenClass: string;
}

/** Returns true for navigator wrappers that wrap child screens rather than rendering a screen. */
export const isNavigatorContainerRoute = (routeName: string | undefined | null): boolean =>
  typeof routeName === 'string' && NAVIGATOR_CONTAINER_ROUTES.has(routeName.trim());

/**
 * Resolves `{ screenName, screenClass }` for GA4 `screen_view`.
 * Returns `null` for empty strings or container wrapper routes (`Main`, `Home`).
 */
export const resolveGaScreenInfo = (
  routeName: string | undefined | null,
): GaScreenInfo | null => {
  if (typeof routeName !== 'string') return null;
  const trimmed = routeName.trim();
  if (!trimmed || NAVIGATOR_CONTAINER_ROUTES.has(trimmed)) return null;

  const mapped = GA_SCREEN_NAME_MAP[trimmed];
  if (mapped) {
    return {
      screenName: mapped,
      screenClass: trimmed.slice(0, 100),
    };
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(
      `[GA4] Unmapped navigation route "${trimmed}" — add it to GA_SCREEN_NAME_MAP in src/firebase/screenNames.ts`,
    );
  }

  return {
    screenName: formatFallbackScreenName(trimmed).slice(0, 100),
    screenClass: trimmed.slice(0, 100),
  };
};
