# Mixpanel mobile starter implementation

This implementation is based on the uploaded mobile ZIP snapshot, not the newer working tree described in chat. It keeps the existing native SDK setup and adds a centralized analytics module plus event hooks only after successful API outcomes.

## Configuration

Set the project token in the local environment or EAS build environment as `EXPO_PUBLIC_MIXPANEL_TOKEN`. It is a client-visible project token, not a server secret; use a test-project token for QA and do not commit a populated `.env` file. `EXPO_PUBLIC_MIXPANEL_SERVER_URL` defaults to `https://api-in.mixpanel.com` for the Asia/Kolkata data residency project. The `.env.example` intentionally contains no token.

The app entry initializes the SDK once. Automatic event tracking is disabled. Events go through `src/analytics/mixpanelAnalytics.ts`; app code should not call the Mixpanel SDK directly.

## Events in this starter

| Event | Trigger | Allowed properties |
|---|---|---|
| `Screen Viewed` | React Navigation route changes (static route names only) | `screen_name` |
| `User Login` | Redux auth state transitions to a newly authenticated user | fixed `auth_method=password` |
| `User Login Failed` | Failed API login attempt | `failure_category` (`invalid_credentials`, `network`, `server`, `other`) |
| `User Logout` | Central auth state transitions to no user, including expiry | none |
| `Lead Created` | Successful full-form or quick-add API response | `entry_point` (`full_form`, `quick_add`) |
| `Lead Updated` | Successful lead update API response | fixed `source_screen=edit_lead` |
| `Lead Status Changed` | Successful status API response | numeric internal status IDs only |
| `Lead Assigned` | Successful owner reassignment API response | fixed `change_type=owner_assignment` |
| `Follow Up Created` | Successful follow-up creation response | limited internal communication-type ID (1–4) |
| `Follow Up Completed`, `Follow Up Reopened`, `Follow Up Rescheduled` | Successful corresponding API response | none |

A restored persisted session is identified but does not produce a new `User Login` event. No profile properties are set. Identity uses only a positive numeric internal `loginId`, prefixed `loginId:`; no fallback to username, email, phone, or other fields exists. Logout is tracked before Mixpanel identity reset.

## Data boundary

The wrapper reconstructs properties from an explicit event-specific allowlist. It does not forward form data, API payloads, response bodies, lead/follow-up IDs, names, emails, phones, notes, credentials, status remarks, owner IDs/names, raw errors, route parameters, or raw URLs. SDK-generated device/app metadata may still be attached by the SDK; review the Mixpanel project settings and privacy notice with the project owner before production rollout.

## QA checklist

1. Add a test-project token locally and rebuild the native app (`mixpanel-react-native` uses native iOS/Android code in this project's default mode; Expo Go alone is not sufficient for native SDK testing).
2. Sign in with a test account and confirm one `User Login` with `auth_method=password` and a distinct ID shaped like `loginId:<numeric internal loginId>`.
3. Navigate between screens and confirm `Screen Viewed` contains static route names, not IDs or deep-link URLs.
4. Create/update a test lead, change its status, reassign its owner, and create/complete/reopen/reschedule a test follow-up. Verify only the events/properties listed above appear.
5. Search Live View and user profiles for sensitive data. No profile properties should be set by this code. Repeat with a failed login and logout/session expiry.
6. Do not switch to the production Mixpanel token until the manager/project owner has approved the identity and tracking scope.

## Integration points

`index.ts`, `src/app/App.tsx`, `src/modules/auth/screens/LoginScreen.tsx`, lead create/update/status/assignment screens/components, `src/modules/followup/screens/FollowUpsScreen.tsx`, `package.json`, `package-lock.json`, and `.env.example` were modified. Original behavior is otherwise retained.
