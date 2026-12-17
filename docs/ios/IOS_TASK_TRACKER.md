# LeadNest iOS Task Tracker

Updated: 2026-12-17
Branch: `feature/iphonesetup`

Tasks 01–52 are recorded as complete per the Project Owner's instruction; they
have not been independently audited during this continuation.

| Task | Status | Notes |
| --- | --- | --- |
| 01–52 | Reported complete | Owner-provided progress; prior work is present in the working tree. |
| 53 — Keyboard and form behavior | Partial | iOS simulator build succeeded. Runtime checks on iPhone 17 Pro confirmed Login Email→Password focus and that the Password Recovery email field and Submit action remain visible with the keyboard open. Add/Edit Lead runtime checks remain unverified because they require an authenticated session. |
| 54 — Shadows, modals and screen polish | Complete (source review) | Reviewed the iOS toast host, schedule picker, tracked modals, call disposition sheet, and update modal. Their safe-area spacing, presentation, shadows, and popup placement are already iOS-specific; no source-level defect required a code change. |
| 55 — Android-only settings cleanup | Complete (source review) | iOS now hides call permission and over-screen controls, uses iOS-specific profile settings copy, hides the Android in-app update card until Task 56 supplies the iOS update flow, and labels the profile footer for iOS. Android rendering remains on the existing branches. `git diff --check` passed for the edited files. |
| 56 — App update experience | Implemented; runtime check pending | Added an iOS-native profile update card that searches Apple software listings, matches the exact iOS bundle ID, compares installed and App Store versions, and offers the App Store listing URL only when a newer version exists. The Android Google Play update component remains unchanged. App Store listing availability and screen behavior still need runtime verification. |
| 57 — UI QA | Partial | Source review confirms the iOS settings guards and platform-specific update-card resolution. Simulator evidence covers only Login Email→Password focus and Password Recovery keyboard layout; Add/Edit Lead forms and the update card remain unverified in an authenticated runtime session. |
| 58 — API and HTTPS audit | Blocked on environment decision | Current active auth and lead API URLs use cleartext HTTP; iOS `Info.plist` disables arbitrary loads and has no host exception. Unauthenticated HEAD checks reached the current HTTP auth/lead services (401) and the documented Azure HTTPS auth/lead pair (401). iOS ATS is the likely reason login maps the request failure to “Unable to connect.” Do not add an insecure ATS exception. Owner must select the intended HTTPS environment or arrange HTTPS for the existing testing environment. |
| 59–62 | Not started | Await the API environment decision before further integration and release-readiness work. |

## Task 53 evidence

- Reviewed `AuthKeyboardView`, `LoginInput`, authentication screens, Add/Edit Lead
  screens, student and academic fields, Profile, and the other form scroll views
  surfaced by repository search.
- No clear source-level defect requiring a code change was identified.
- Launched the app on an iPhone 17 Pro simulator after the Project Owner authorized
  simulator use.
- Login and Password Recovery keyboard behavior passed the observed checks.
- Add/Edit Lead long-form focus visibility was not runtime-tested; authentication
  credentials were not available, and no credentials were entered.
- `xcodebuild` completed with `** BUILD SUCCEEDED **` using output under `/private/tmp`.
