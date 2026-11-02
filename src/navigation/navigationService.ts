import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

type PendingNavigation = { name: string; params?: any };

/**
 * The latest navigation requested before the signed-in screens exist (cold start from a notification or a
 * leadnest:// link, or while the login screen is showing). Opened by flushPendingNavigation once they do.
 */
let pending: PendingNavigation | null = null;

/** True when the signed-in stack (AppStackNavigator) is mounted, so its screens can be navigated to. */
const isMainStackMounted = () =>
  navigationRef.isReady() && !!navigationRef.getRootState()?.routeNames?.includes('Main');

export function navigate(name: string, params?: any) {
  if (isMainStackMounted()) {
    navigationRef.navigate(name, params);
    return;
  }
  pending = { name, params };
}

/** Called from NavigationContainer onReady / onStateChange, e.g. right after sign-in. */
export function flushPendingNavigation() {
  if (!pending || !isMainStackMounted()) return;
  const { name, params } = pending;
  pending = null;
  navigationRef.navigate(name, params);
}

/** The focused screen's name, for crash breadcrumbs. */
export function getCurrentRouteName(): string | undefined {
  return navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
}
