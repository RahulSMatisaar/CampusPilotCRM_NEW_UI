import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import ts from 'typescript';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

const gaOps = [];
const mpOps = [];

globalThis.__DEV__ = false;
globalThis.__gaOps = gaOps;
globalThis.__mpOps = mpOps;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier === '@react-native-firebase/analytics' ||
      specifier === 'mixpanel-react-native' ||
      specifier === 'react-native-mmkv' ||
      specifier === 'expo-secure-store' ||
      specifier === 'expo-crypto'
    ) {
      return { shortCircuit: true, url: `mock://${specifier}` };
    }
    if (
      specifier.startsWith('.') &&
      !context.parentURL?.includes('/node_modules/') &&
      !/\.(ts|tsx|js|mjs|cjs)$/.test(specifier)
    ) {
      for (const ext of ['.ts', '.tsx', '.js']) {
        const candidateUrl = new URL(`${specifier}${ext}`, context.parentURL);
        if (fs.existsSync(candidateUrl)) {
          return nextResolve(`${specifier}${ext}`, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://@react-native-firebase/analytics') {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          const mod = {
            setAnalyticsCollectionEnabled: async (enabled) => {
              globalThis.__gaOps.push({ op: 'setAnalyticsCollectionEnabled', enabled });
            },
            setUserId: async (userId) => {
              await Promise.resolve();
              globalThis.__gaOps.push({ op: 'setUserId', userId });
            },
            setUserProperties: async (props) => {
              await Promise.resolve();
              globalThis.__gaOps.push({ op: 'setUserProperties', props });
            },
            logEvent: async (name, params) => {
              await Promise.resolve();
              globalThis.__gaOps.push({ op: 'logEvent', name, params });
            },
            logScreenView: async (params) => {
              await Promise.resolve();
              globalThis.__gaOps.push({ op: 'logScreenView', params });
            },
          };
          export const FirebaseAnalyticsTypes = {};
          export default () => mod;
        `,
      };
    }
    if (url === 'mock://mixpanel-react-native') {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          export class Mixpanel {
            setLoggingEnabled() {}
            async init() {}
            async identify(id) { globalThis.__mpOps.push({ op: 'identify', id }); }
            getPeople() { return { set: (props) => globalThis.__mpOps.push({ op: 'peopleSet', props }) }; }
            registerSuperProperties(props) { globalThis.__mpOps.push({ op: 'superProps', props }); }
            track(name, props) { globalThis.__mpOps.push({ op: 'track', name, props }); }
            async reset() { globalThis.__mpOps.push({ op: 'reset' }); }
          }
        `,
      };
    }
    if (
      url === 'mock://react-native-mmkv' ||
      url === 'mock://expo-secure-store' ||
      url === 'mock://expo-crypto'
    ) {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          export const createMMKV = () => ({ getString: () => null, set: () => {}, remove: () => {}, clearAll: () => {}, getAllKeys: () => [] });
          export const deleteMMKV = () => {};
          export const getItem = () => null;
          export const setItem = () => {};
          export const getItemAsync = async () => null;
          export const setItemAsync = async () => {};
          export const getRandomBytes = () => new Uint8Array(32);
          export default {};
        `,
      };
    }
    if (url.startsWith('file://') && !url.includes('/node_modules/') && url.endsWith('.ts')) {
      const source = fs.readFileSync(new URL(url), 'utf8');
      const transpiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      });
      return {
        shortCircuit: true,
        format: 'module',
        source: transpiled.outputText,
      };
    }
    return nextLoad(url, context);
  },
});

const ga = await import('../src/firebase/analytics.ts');
const screenNames = await import('../src/firebase/screenNames.ts');
const mp = await import('../src/analytics/mixpanelAnalytics.ts');

const makeJwtWithRoles = (roles) => {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': roles,
    }),
  ).toString('base64url');
  return `${header}.${payload}.signature`;
};

describe('Mobile GA4 Privacy, Identity & Screen Tracking Regression', () => {
  beforeEach(async () => {
    await ga.resetGoogleAnalyticsUser();
    gaOps.length = 0;
    mpOps.length = 0;
  });

  it('1. Login identifies user with numeric loginId and enriched PII-free user_login', async () => {
    const adminUser = {
      loginId: 57,
      personId: 5001,
      tenantId: 9,
      organizationId: 12,
      username: 'rahul.admin@matisaar.com',
      email: 'rahul.admin@matisaar.com',
      fullName: 'Rahul Suryawanshi',
      mobileNumber: '9876543210',
      isActive: true,
      statusName: 'Active',
      roles: ['Admin'],
    };

    await mp.trackLoginAfterIdentify(adminUser.loginId, adminUser.username, adminUser, null);
    await ga.flushGoogleAnalyticsQueue();

    const setIdOps = gaOps.filter(o => o.op === 'setUserId');
    const setPropsOps = gaOps.filter(o => o.op === 'setUserProperties');
    const loginEvent = gaOps.find(o => o.op === 'logEvent' && o.name === 'user_login');

    assert.equal(setIdOps.at(-1)?.userId, '57');
    assert.deepEqual(setPropsOps.at(-1)?.props, {
      user_role: 'admin',
      tenant_id: '9',
      organization_id: '12',
      account_status: 'active',
    });

    assert.ok(loginEvent, 'Expected user_login event to be logged');
    assert.equal(loginEvent.params.auth_method, 'password');
    assert.equal(loginEvent.params.user_role, 'admin');
    assert.equal(loginEvent.params.tenant_id, '9');
    assert.equal(loginEvent.params.organization_id, '12');
    assert.ok(
      typeof loginEvent.params.login_timestamp === 'string' &&
        loginEvent.params.login_timestamp.length >= 20,
    );
    for (const forbidden of ['username', 'email', 'fullname', 'full_name', 'mobilenumber', 'phone']) {
      assert.equal(Object.hasOwn(loginEvent.params, forbidden), false);
    }
  });

  it('2. Rejects missing or non-numeric loginId and never falls back to id/email/username', async () => {
    await ga.identifyGoogleAnalyticsUser({
      id: 999,
      userId: 888,
      email: 'user@example.com',
      username: 'user@example.com',
      roles: ['Admin'],
    });
    await ga.identifyGoogleAnalyticsUser({
      loginId: 'user@example.com',
      roles: ['Admin'],
    });
    await ga.identifyGoogleAnalyticsUser({
      loginId: 0,
      roles: ['Admin'],
    });

    assert.equal(gaOps.length, 0);
  });

  it('3. Session restoration synchronizes GA4 identity with zero synthetic login events', async () => {
    const restoredUser = {
      loginId: 57,
      tenantId: 9,
      organizationId: 12,
      email: 'restored@example.com',
      isActive: true,
      roles: ['Counselor'],
    };

    await ga.identifyGoogleAnalyticsUser(restoredUser, makeJwtWithRoles(['Reporting Manager']));

    const setIdOps = gaOps.filter(o => o.op === 'setUserId');
    const setPropsOps = gaOps.filter(o => o.op === 'setUserProperties');
    const loginEvents = gaOps.filter(o => o.op === 'logEvent' && o.name === 'user_login');

    assert.equal(setIdOps.length, 1);
    assert.equal(setIdOps[0].userId, '57');
    assert.deepEqual(setPropsOps[0].props, {
      user_role: 'reporting-manager',
      tenant_id: '9',
      organization_id: '12',
      account_status: 'active',
    });
    assert.equal(loginEvents.length, 0, 'Session restore must never emit synthetic user_login');
  });

  it('4. Profile hydration updates GA4 user properties on metadata change and deduplicates repeats', async () => {
    const initialUser = {
      loginId: 57,
      tenantId: 9,
      organizationId: 12,
      roles: ['Counselor'],
    };
    await ga.identifyGoogleAnalyticsUser(initialUser, null);
    await ga.identifyGoogleAnalyticsUser({ ...initialUser }, null);

    assert.equal(gaOps.filter(o => o.op === 'setUserProperties').length, 1);

    const hydratedUser = {
      ...initialUser,
      organizationId: 15,
      isActive: true,
      statusName: 'Active',
      roles: ['Reporting Manager'],
    };
    await ga.identifyGoogleAnalyticsUser(hydratedUser, null);

    const propUpdates = gaOps.filter(o => o.op === 'setUserProperties');
    assert.equal(propUpdates.length, 2);
    assert.deepEqual(propUpdates[1].props, {
      user_role: 'reporting-manager',
      tenant_id: '9',
      organization_id: '15',
      account_status: 'active',
    });
    assert.equal(
      gaOps.filter(o => o.op === 'logEvent' && o.name === 'user_login').length,
      0,
    );
  });

  it('5. Logout clears GA4 user_id and all user properties after logging user_logout', async () => {
    const userA = {
      loginId: 57,
      tenantId: 9,
      organizationId: 12,
      isActive: true,
      roles: ['Admin'],
    };
    await ga.identifyGoogleAnalyticsUser(userA, null);
    gaOps.length = 0;

    await mp.trackLogoutAndResetIdentity();

    const logoutIdx = gaOps.findIndex(o => o.op === 'logEvent' && o.name === 'user_logout');
    const clearIdIdx = gaOps.findIndex(o => o.op === 'setUserId' && o.userId === null);
    const clearPropsIdx = gaOps.findIndex(
      o =>
        o.op === 'setUserProperties' &&
        o.props.user_role === null &&
        o.props.tenant_id === null &&
        o.props.organization_id === null &&
        o.props.account_status === null,
    );

    assert.ok(logoutIdx >= 0, 'Expected user_logout event');
    assert.ok(clearIdIdx > logoutIdx, 'setUserId(null) must occur after user_logout');
    assert.ok(clearPropsIdx > logoutIdx, 'setUserProperties(nulls) must occur after user_logout');
  });

  it('6. Account switching closes previous identity before identifying new numeric loginId', async () => {
    const userA = {
      loginId: 57,
      tenantId: 9,
      organizationId: 12,
      isActive: true,
      roles: ['Admin'],
    };
    const userB = {
      loginId: 99,
      tenantId: 9,
      organizationId: 18,
      personStatus: 2,
      roles: ['Counselor'],
    };

    await ga.identifyGoogleAnalyticsUser(userA, null);
    gaOps.length = 0;

    await mp.trackLogoutAndResetIdentity();
    await mp.trackLoginAfterIdentify(userB.loginId, 'counselor@matisaar.com', userB, null);
    await ga.flushGoogleAnalyticsQueue();

    const sequence = gaOps.map(o =>
      o.op === 'logEvent'
        ? `event:${o.name}`
        : o.op === 'setUserId'
          ? `setUserId:${o.userId}`
          : o.op,
    );

    assert.deepEqual(sequence, [
      'event:user_logout',
      'setUserId:null',
      'setUserProperties',
      'setUserId:99',
      'setUserProperties',
      'event:user_login',
    ]);
    assert.deepEqual(gaOps.filter(o => o.op === 'setUserProperties').at(-1).props, {
      user_role: 'counselor',
      tenant_id: '9',
      organization_id: '18',
      account_status: 'suspended',
    });

    // Re-identifying the same account after logout must re-apply GA4 identity
    await mp.trackLogoutAndResetIdentity();
    gaOps.length = 0;
    await ga.identifyGoogleAnalyticsUser(userB, null);
    assert.equal(gaOps.find(o => o.op === 'setUserId')?.userId, '99');
  });

  it('7. PII filtering strips PII keys and PII-shaped values from events and user properties', async () => {
    const sanitized = ga.sanitizeGaParams({
      entry_point: 'quick_add',
      tenant_id: '9',
      organization_id: '12',
      from_status_id: 1,
      to_status_id: 2,
      filter: 'Assigned',
      login_timestamp: '2026-12-02T07:05:00.000Z',
      email: 'leak@example.com',
      user_name: 'rahul',
      student_name: 'Aarav Sharma',
      leadName: 'Priya Verma',
      mobileNumber: '9876543210',
      whatsapp_no: '+919876543210',
      accessToken: 'abc',
      password: 'secret',
      label_with_email: 'hidden@matisaar.com',
      note_with_phone: '+91 98765-43210',
      numeric_phone: 9876543210,
      header_with_jwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.sig',
      bearer_val: 'Bearer mysecrettoken123',
    });

    assert.deepEqual(sanitized, {
      entry_point: 'quick_add',
      tenant_id: '9',
      organization_id: '12',
      from_status_id: 1,
      to_status_id: 2,
      filter: 'Assigned',
      login_timestamp: '2026-12-02T07:05:00.000Z',
    });

    const malformedUser = {
      loginId: 77,
      tenantId: 'oops@example.com',
      organizationId: '+919876543210',
      roles: ['Admin'],
    };
    const ctx = ga.resolveAnalyticsContext(malformedUser, null);
    assert.equal(ctx?.userId, '77');
    assert.equal(ctx?.tenantId, null);
    assert.equal(ctx?.organizationId, null);
  });

  it('8. Screen tracking maps all registered navigator routes, ignores containers, and preserves events', async () => {
    const navFiles = [
      'src/navigation/AuthNavigator.tsx',
      'src/navigation/AppStackNavigator.tsx',
      'src/navigation/BottomTabNavigator.tsx',
      'src/navigation/DrawerNavigator.tsx',
    ];

    const discoveredRoutes = new Set();
    for (const relPath of navFiles) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      for (const match of content.matchAll(/<(?:Stack|Tab|Drawer)\.Screen[\s\S]*?\bname="([^"]+)"/g)) {
        discoveredRoutes.add(match[1]);
      }
    }

    assert.ok(discoveredRoutes.size >= 25, `Expected >=25 routes, found ${discoveredRoutes.size}`);

    for (const route of discoveredRoutes) {
      if (screenNames.isNavigatorContainerRoute(route)) {
        assert.equal(screenNames.resolveGaScreenInfo(route), null);
      } else {
        assert.ok(
          Object.hasOwn(screenNames.GA_SCREEN_NAME_MAP, route),
          `Registered route "${route}" must exist in GA_SCREEN_NAME_MAP`,
        );
      }
    }

    await ga.trackGoogleAnalyticsScreen('Main');
    await ga.trackGoogleAnalyticsScreen('Home');
    assert.equal(gaOps.filter(o => o.op === 'logScreenView').length, 0);

    await ga.trackGoogleAnalyticsScreen('LeadDetails');
    await ga.trackGoogleAnalyticsScreen('FollowUps');
    const views = gaOps.filter(o => o.op === 'logScreenView').map(o => o.params);
    assert.deepEqual(views, [
      { screen_name: 'Lead Details', screen_class: 'LeadDetails' },
      { screen_name: 'Follow-ups', screen_class: 'FollowUps' },
    ]);

    // Existing business analytics events remain functional and normalized
    await mp.trackAnalyticsEvent('Lead Created', { entry_point: 'full_form' });
    await mp.trackAnalyticsEvent('Follow Up Created', { communication_type_id: 2 });
    await ga.trackGoogleAnalyticsEvent('call_sync_completed', {
      call_type: 'outgoing',
      call_status: 'Answered',
      has_recording: true,
    });

    const events = gaOps.filter(o => o.op === 'logEvent');
    assert.deepEqual(events, [
      { op: 'logEvent', name: 'lead_created', params: { entry_point: 'full_form' } },
      { op: 'logEvent', name: 'follow_up_created', params: { communication_type_id: 2 } },
      {
        op: 'logEvent',
        name: 'call_sync_completed',
        params: { call_type: 'outgoing', call_status: 'Answered', has_recording: true },
      },
    ]);
  });

  it('9. Redux authSlice transitions preserve loginId and support profile hydration and logout cleanup', async () => {
    const authSliceMod = await import('../src/store/slices/authSlice.ts');
    const authReducer = authSliceMod.default;
    const { loginSuccess, userProfileUpdated, tokenRefreshed, logout } = authSliceMod;

    let state = authReducer(undefined, { type: '@@INIT' });
    assert.equal(state.isAuthenticated, false);
    assert.equal(ga.resolveAnalyticsContext(state.user, state.accessToken), null);

    state = authReducer(
      state,
      loginSuccess({
        accessToken: makeJwtWithRoles(['Admin']),
        refreshToken: 'refresh-1',
        user: {
          loginId: 57,
          tenantId: 9,
          organizationId: 12,
          username: 'admin@matisaar.com',
          fullName: 'Admin User',
          email: 'admin@matisaar.com',
          roles: ['Admin'],
          userTypes: [],
          permissions: [],
        },
      }),
    );

    await ga.identifyGoogleAnalyticsUser(state.user, state.accessToken);
    assert.equal(gaOps.findLast(o => o.op === 'setUserId')?.userId, '57');
    assert.deepEqual(gaOps.findLast(o => o.op === 'setUserProperties')?.props, {
      user_role: 'admin',
      tenant_id: '9',
      organization_id: '12',
      account_status: null,
    });

    state = authReducer(
      state,
      userProfileUpdated({
        organizationId: 15,
        isActive: true,
        statusName: 'Active',
      }),
    );
    await ga.identifyGoogleAnalyticsUser(state.user, state.accessToken);
    assert.deepEqual(gaOps.findLast(o => o.op === 'setUserProperties')?.props, {
      user_role: 'admin',
      tenant_id: '9',
      organization_id: '15',
      account_status: 'active',
    });

    state = authReducer(
      state,
      tokenRefreshed({
        accessToken: makeJwtWithRoles(['Reporting Manager']),
      }),
    );
    await ga.identifyGoogleAnalyticsUser(state.user, state.accessToken);
    assert.equal(
      gaOps.findLast(o => o.op === 'setUserProperties')?.props.user_role,
      'reporting-manager',
    );

    state = authReducer(state, logout());
    assert.equal(state.isAuthenticated, false);
    assert.equal(ga.resolveAnalyticsContext(state.user, state.accessToken), null);
    await mp.trackLogoutAndResetIdentity();
    await ga.flushGoogleAnalyticsQueue();
    assert.equal(gaOps.findLast(o => o.op === 'setUserId')?.userId, null);
    assert.deepEqual(gaOps.findLast(o => o.op === 'setUserProperties')?.props, {
      user_role: null,
      tenant_id: null,
      organization_id: null,
      account_status: null,
    });
  });
});
