import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

type PendingNavigation = {
  name: string;
  params?: any;
  timestamp: number;
  retries?: number;
};

/**
 * Tab routes inside BottomTabNavigator (which is inside Drawer 'Main' -> 'Home').
 */
const TAB_ROUTES = new Set([
  'Dashboard',
  'Leads',
  'FollowUps',
  'Team',
  'Reports',
  'Profile',
  'Activities',
]);

let pending: PendingNavigation | null = null;

/**
 * True when the signed-in stack (AppStackNavigator) is mounted, so its screens can be navigated to.
 */
export const isMainStackMounted = (): boolean =>
  navigationRef.isReady() && Boolean(navigationRef.getRootState()?.routeNames?.includes('Main'));

/**
 * True when the NavigationContainer has mounted and is ready to accept commands.
 */
export const isNavigationReady = (): boolean => navigationRef.isReady();

/**
 * Dispatches navigation to the target screen, correctly resolving nested tab / drawer structures.
 */
function performNavigate(name: string, params?: any): boolean {
  if (!navigationRef.isReady()) return false;

  try {
    // 1. Bottom tabs (Main -> Home -> TabScreen)
    if (TAB_ROUTES.has(name)) {
      navigationRef.navigate('Main', {
        screen: 'Home',
        params: {
          screen: name,
          params,
        },
      });
      return true;
    }

    // 2. Drawer Settings screen (Main -> Settings)
    if (name === 'Settings') {
      navigationRef.navigate('Main', {
        screen: 'Settings',
        params,
      });
      return true;
    }

    // 3. Direct AppStackNavigator screens (LeadDetails, AddLead, EditLead, etc.)
    navigationRef.navigate(name, params);
    return true;
  } catch (error) {
    console.warn(`[NavigationService] Failed to navigate to "${name}":`, error);
    return false;
  }
}

/**
 * Navigates to a screen if the authenticated main stack is mounted,
 * or queues the navigation intent until the user signs in / main stack mounts.
 */
export function navigate(name: string, params?: any) {
  if (isMainStackMounted()) {
    const success = performNavigate(name, params);
    if (success) return;
  }

  console.warn(`[NavigationService] Queuing navigation to "${name}" (main stack mounted: ${isMainStackMounted()})`);
  pending = { name, params, timestamp: Date.now() };
}

/**
 * Called from NavigationContainer onReady / onStateChange, or right after sign-in.
 * Executes any queued navigation intent if the main stack is ready.
 */
export function flushPendingNavigation() {
  if (!pending) return;

  // Discard intents older than 5 minutes to avoid stale jumps
  if (Date.now() - pending.timestamp > 300000) {
    console.warn(`[NavigationService] Discarding stale pending navigation to "${pending.name}"`);
    pending = null;
    return;
  }

  if (!isMainStackMounted()) return;

  const queued = pending;
  pending = null;
  console.warn(`[NavigationService] Executing queued navigation to "${queued.name}"`);
  const success = performNavigate(queued.name, queued.params);
  if (!success && !pending && (queued.retries ?? 0) < 3) {
    pending = { ...queued, retries: (queued.retries ?? 0) + 1 };
  }
}

/**
 * Clears any pending navigation intent (e.g. on explicit logout),
 * or only clears it when the pending destination matches `routeName`.
 */
export function clearPendingNavigation(routeName?: string) {
  if (!pending) return;
  if (!routeName || pending.name === routeName) {
    pending = null;
  }
}

/** The focused screen's name, for crash breadcrumbs. */
export function getCurrentRouteName(): string | undefined {
  return navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
}
