# LeadNest iOS Development — One-Hour Task Execution Plan

- **Project:** LeadNest (CampusPilotCRM)
- **Branch:** `feature/iphonesetup`
- **Approval basis:** BA approved implementing all functionality supported by iOS.
- **Source:** Project Owner-provided execution plan, saved 2026-12-17.
- **Status tracker:** see [IOS_TASK_TRACKER.md](./IOS_TASK_TRACKER.md)

> This document is the single source of truth for the 62-task plan. Do not reorder or
> skip tasks without Orchestrator approval. Report after every task using the
> mandatory Hourly Reporting Template at the end of this file.

---

## 1. Overall Instructions

You are the Orchestrator responsible for iOS development of LeadNest (CampusPilotCRM).

The BA has approved implementing all functionality supported by iOS.

**Absolute rule: Do not modify Android code, configuration, functionality or behavior.**

Divide all work into independent tasks of approximately 1 hour each.

For every task:

1. Assign the appropriate agent.
2. Give the agent one clearly defined objective.
3. Define expected output and acceptance criteria.
4. Review the result before starting another task.
5. Record progress and remaining blockers.

If a task cannot safely be completed within one hour, split it into smaller tasks.

Do not rush, skip testing or mark incomplete work as completed.

---

## 2. Permanent Restrictions

- Branch: `feature/iphonesetup`.
- Never modify `android/` or `native/android/`.
- Never change Android Gradle files, manifests, Kotlin/Java modules or Android-specific functionality.
- Never run `expo prebuild --clean`.
- Do not upgrade dependencies without impact analysis and approval.
- Do not run the app or simulator unless explicitly authorized.
- Build/compile verification is permitted when appropriate.
- No backend changes, deployment or App Store submission without approval.
- Never commit or push unless explicitly instructed.
- Preserve existing user changes.

Use `.ios.tsx` and `.ios.ts` implementations where appropriate. Preserve existing Android behavior in shared files.

---

## 3. Agent Responsibilities

1. **Configuration Agent:** Environment, Xcode, CocoaPods and iOS configuration.
2. **Business Analyst:** Requirements and acceptance criteria.
3. **Software Planner:** Source analysis, dependencies and implementation sequence.
4. **Senior Developer:** iOS implementation.
5. **QA Agent:** Testing, regression checks and Android protection verification.
6. **Orchestrator:** Assign tasks, review results and report directly to the Project Owner.

---

## PHASE 1 — Repository and Environment Verification

### Task 01 — Repository status (1 hour)
Agent: Configuration

- Verify current Git branch.
- Check Git status and existing uncommitted changes.
- Verify latest commits and remote tracking.
- Confirm Android directories are untouched.
- Identify the current iOS project structure.

Deliverable: Repository baseline report.

### Task 02 — iOS environment audit (1 hour)
Agent: Configuration

Verify:
- Xcode and iOS SDK.
- CocoaPods.
- Node.js and npm.
- Ruby and CocoaPods versions.
- Expo CLI and React Native versions.
- Available simulator runtimes.

Deliverable: Environment verification report and missing dependencies.

### Task 03 — Native iOS project audit (1 hour)
Agent: Software Planner

Inspect:
- `ios/LeadNest.xcodeproj`
- `ios/LeadNest.xcworkspace`
- `ios/Podfile`
- `ios/Podfile.properties.json`
- `ios/LeadNest/Info.plist`
- `ios/LeadNest/AppDelegate.swift`
- iOS entitlements.

Deliverable: iOS project configuration checklist.

### Task 04 — Source-code platform audit (1 hour)
Agent: Software Planner

- Identify Android-only imports in shared TypeScript files.
- Identify existing `Platform.OS` checks.
- Identify Android-only screens and navigation.
- Identify modules requiring `.ios.ts` alternatives.

Deliverable: iOS incompatibility and file dependency list.

---

## PHASE 2 — Firebase and Native Configuration

### Task 05 — Firebase file verification (1 hour)
Agent: Configuration

Verify:
- Testing plist.
- Production plist.
- Bundle identifiers.
- Firebase project IDs.
- File locations.
- Git tracking.

Do not expose Firebase private configuration values in reports.

Deliverable: Firebase configuration verification.

### Task 06 — Firebase environment selection design (1 hour)
Agent: Software Planner

Plan:
- Testing build selects Testing plist.
- Production build selects Production plist.
- Only one active Firebase configuration per build.
- Define how Expo prebuild preserves the selection.

Deliverable: Environment selection design.

### Task 07 — Firebase iOS implementation (1 hour)
Agent: Senior Developer

Implement the approved iOS-only Firebase plist selection mechanism.

Preserve existing Android Firebase configuration.

Deliverable: iOS Firebase environment selection implementation.

### Task 08 — Firebase AppDelegate compatibility (1 hour)
Agent: Senior Developer

Investigate the React Native Firebase 20.1.0 Swift AppDelegate issue.

Implement a compatible iOS-only solution without duplicating Firebase initialization.

Deliverable: AppDelegate compatibility fix.

### Task 09 — Crashlytics configuration (1 hour)
Agent: Senior Developer

- Investigate missing `GOOGLE_APP_ID`.
- Verify the Crashlytics build phase.
- Configure Release dSYM upload.
- Preserve Android Crashlytics.

Deliverable: Crashlytics configuration and verification report.

### Task 10 — iOS permissions and privacy (1 hour)
Agent: Senior Developer

Review and configure only necessary:
- Notification usage.
- Microphone usage, only if needed by approved features.
- Face ID, only if implemented.
- Background modes and entitlements.
- Privacy descriptions.

Deliverable: iOS privacy and permission configuration.

---

## PHASE 3 — Authentication and Navigation

### Task 11 — Authentication flow audit (1 hour)
Agent: Software Planner

Inspect:
- Login.
- OTP.
- Forgot password.
- Reset password.
- JWT refresh.
- Session restoration.
- DialerGate dependencies.

Deliverable: Authentication implementation plan.

### Task 12 — iOS authentication navigation (1 hour)
Agent: Senior Developer

Implement the iOS authentication entry flow.

Remove Android-only DialerGate requirements from the iOS journey without changing Android navigation.

Deliverable: iOS authentication navigation.

### Task 13 — Secure storage verification (1 hour)
Agent: Senior Developer

Verify:
- iOS Keychain integration.
- Secure key persistence.
- Encrypted MMKV.
- Session restoration.
- Logout and storage clearing.

Deliverable: Secure storage implementation or blocker report.

### Task 14 — Role-based navigation (1 hour)
Agent: Senior Developer

Verify and implement iOS navigation for:
- Admin.
- Reporting Manager.
- Counselor.

Preserve existing role permissions and business rules.

Deliverable: iOS role-based navigation.

### Task 15 — Authentication QA (1 hour)
Agent: QA

Review login, OTP, reset password, token refresh and session behavior through available authorized tests.

Deliverable: Authentication QA report.

---

## PHASE 4 — Core CRM Functionality

### Task 16 — Dashboard (1 hour)
Agent: Senior Developer

Review and implement iOS-compatible dashboard layouts and role-specific information.

Deliverable: Dashboard implementation report.

### Task 17 — Lead listing (1 hour)
Agent: Senior Developer

Verify lead listing, pagination, caching, search and filters.

Deliverable: iOS-compatible lead listing.

### Task 18 — Lead creation (1 hour)
Agent: Senior Developer

Verify and implement the Add Lead workflow, forms and validation.

Deliverable: Add Lead implementation.

### Task 19 — Lead editing (1 hour)
Agent: Senior Developer

Verify Edit Lead, tabs, customer information and existing validation.

Deliverable: Edit Lead implementation.

### Task 20 — Lead details and timeline (1 hour)
Agent: Senior Developer

Verify:
- Lead details.
- Customer timeline.
- Assigned information.
- Submitted documents.
- Existing activity information.

Deliverable: Lead details implementation.

### Task 21 — Employee and team screens (1 hour)
Agent: Senior Developer

Implement iOS-compatible team and employee screens.

Preserve role-specific visibility.

Deliverable: Team and employee screen report.

### Task 22 — Core CRM QA (1 hour)
Agent: QA

Review lead CRUD, search, filters, pagination, role access and data consistency.

Deliverable: Core CRM QA report.

---

## PHASE 5 — Follow-ups, Calendar and Documents

### Task 23 — Follow-up module (1 hour)
Agent: Senior Developer

Implement today, overdue and upcoming follow-ups.

Deliverable: Follow-up implementation.

### Task 24 — Calendar UI (1 hour)
Agent: Senior Developer

Review calendar layout, navigation and iOS screen compatibility.

Deliverable: Calendar implementation.

### Task 25 — Date and time picker (1 hour)
Agent: Senior Developer

Implement iOS-specific date/time picker presentation.

Preserve IST scheduling and existing Android picker behavior.

Deliverable: Date/time picker implementation.

### Task 26 — Document picker (1 hour)
Agent: Senior Developer

Verify iOS Files integration and document selection.

Deliverable: iOS document selection.

### Task 27 — Attachment uploads (1 hour)
Agent: Senior Developer

Verify PDF, DOCX, JPG and PNG uploads using existing API contracts.

Deliverable: Attachment upload implementation.

### Task 28 — Follow-up and document QA (1 hour)
Agent: QA

Review calendar, scheduling, IST conversion, document selection and upload behavior.

Deliverable: QA report.

---

## PHASE 6 — Communication Features

### Task 29 — Email module (1 hour)
Agent: Senior Developer

Verify email templates, preview, attachments and scheduling.

Deliverable: Email compatibility implementation.

### Task 30 — SMS module (1 hour)
Agent: Senior Developer

Verify backend SMS workflows, templates and scheduling.

Deliverable: SMS implementation.

### Task 31 — WhatsApp module (1 hour)
Agent: Senior Developer

Verify official WhatsApp API and personal WhatsApp linking.

Implement iOS-compatible URL handling and fallback.

Deliverable: WhatsApp implementation.

### Task 32 — Communication QA (1 hour)
Agent: QA

Verify email, SMS and WhatsApp workflows using authorized test accounts and services.

Deliverable: Communication QA report.

---

## PHASE 7 — iPhone Calling and Recording Playback

### Task 33 — Calling architecture isolation (1 hour)
Agent: Software Planner

Identify Android-only calling dependencies and define iOS-specific alternatives.

Do not modify Android calling code.

Deliverable: iOS calling design.

### Task 34 — iPhone click-to-call (1 hour)
Agent: Senior Developer

Implement `tel:` URL handling from LeadNest.

The user must confirm the call through Apple's interface.

Deliverable: iOS click-to-call implementation.

### Task 35 — Manual call disposition (1 hour)
Agent: Senior Developer

Implement manual call outcome entry:
- Answered.
- Not Answered.
- Follow-up Required.
- Optional notes.

Verify the existing CRM API contract before saving outcomes.

Deliverable: Manual call outcome implementation.

### Task 36 — Recording playback audit (1 hour)
Agent: Software Planner

Identify supported and unsupported audio formats.

Check recording URLs, downloads and existing playback implementation.

Deliverable: Audio compatibility report.

### Task 37 — iOS recording playback (1 hour)
Agent: Senior Developer

Implement playback for supported formats:
- M4A.
- MP3.
- AAC.
- WAV.

Document AMR, 3GP and Opus conversion requirements separately.

Deliverable: iOS recording playback implementation.

### Task 38 — Calling and playback QA (1 hour)
Agent: QA

Verify the click-to-call flow, manual disposition and recording playback using authorized tests.

Deliverable: Calling and playback QA report.

**Do not implement cellular recording, call-log access, SIM selection, floating overlays or VoIP.**

---

## PHASE 8 — Notifications and Deep Linking

### Task 39 — Notification architecture audit (1 hour)
Agent: Software Planner

Inspect:
- Firebase Messaging.
- Notifee.
- Background handlers.
- Notification inbox.
- Android-only notification logic.

Deliverable: iOS notification architecture plan.

### Task 40 — Notifee compatibility investigation (1 hour)
Agent: Configuration / Software Planner

Investigate Notifee 9.1.8 compatibility with React Native 0.86 and New Architecture.

Recommend the safest iOS solution.

Do not replace Android notification functionality.

Deliverable: Compatibility decision.

### Task 41 — APNs configuration (1 hour)
Agent: Configuration

Review Apple Developer configuration, APNs authentication key requirements, Firebase APNs configuration and iOS entitlements.

Do not create or upload credentials without authorization.

Deliverable: APNs setup checklist.

### Task 42 — Notification permission flow (1 hour)
Agent: Senior Developer

Implement iOS notification permission requests and authorization handling.

Deliverable: iOS permission flow.

### Task 43 — Push notification handling (1 hour)
Agent: Senior Developer

Implement the approved iOS foreground/background notification handling.

Deliverable: Push notification implementation.

### Task 44 — Notification inbox and deep links (1 hour)
Agent: Senior Developer

Verify notification inbox synchronization and `leadnest://` navigation.

Deliverable: Notification inbox and deep-link implementation.

### Task 45 — Notification QA (1 hour)
Agent: QA

Review available foreground, background, tap-routing and physical-device test requirements.

Clearly report tests that cannot be completed without a real iPhone.

Deliverable: Notification QA report.

---

## PHASE 9 — Analytics and Monitoring

### Task 46 — Firebase Analytics (1 hour)
Agent: Senior Developer

Verify iOS Firebase Analytics initialization and sanitized event tracking.

Preserve existing non-PII analytics rules.

Deliverable: Firebase Analytics implementation.

### Task 47 — Mixpanel (1 hour)
Agent: Senior Developer

Verify iOS Mixpanel initialization, event tracking and static-framework integration.

Deliverable: Mixpanel implementation.

### Task 48 — Matisaar Pulse (1 hour)
Agent: Senior Developer

Adapt iOS telemetry while removing dependencies on Android cellular phone-state monitoring.

Deliverable: iOS Pulse implementation.

### Task 49 — Analytics QA (1 hour)
Agent: QA

Verify event delivery, PII sanitization and error reporting.

Deliverable: Analytics QA report.

---

## PHASE 10 — iOS UI and App Experience

### Task 50 — Toast and snackbar (1 hour)
Agent: Senior Developer

Implement visible iOS toast/snackbar feedback.

Ensure existing Android toast behavior is preserved.

Deliverable: iOS toast implementation.

### Task 51 — Icon fonts (1 hour)
Agent: Senior Developer

Audit and configure the required icon fonts.

Deliverable: iOS icon configuration.

### Task 52 — Safe areas and screen layouts (1 hour)
Agent: Senior Developer

Review iPhone safe areas, bottom tabs, status bar and navigation spacing.

Deliverable: Layout improvements.

### Task 53 — Keyboard and form behavior (1 hour)
Agent: Senior Developer

Review keyboard avoidance, scrolling, input focus and form usability.

Deliverable: iOS form behavior improvements.

### Task 54 — Shadows, modals and screen polish (1 hour)
Agent: Senior Developer

Review iOS shadows, modal presentation, popup messages and screen spacing.

Deliverable: UI polish report.

### Task 55 — Android-only settings cleanup (1 hour)
Agent: Senior Developer

Hide Android-only permissions, overlay instructions, SIM settings and Google Play wording from iOS screens.

Do not delete or change their Android implementations.

Deliverable: iOS settings and profile adjustments.

### Task 56 — App update experience (1 hour)
Agent: Senior Developer

Remove Google Play update UI from iOS and implement an appropriate App Store redirect/version-check experience.

Deliverable: iOS update flow.

### Task 57 — UI QA (1 hour)
Agent: QA

Review screen consistency, icons, safe areas, keyboards, date pickers, modals and error feedback.

Deliverable: UI QA report.

---

## PHASE 11 — Security, Integration and Release Readiness

### Task 58 — API and HTTPS audit (1 hour)
Agent: Software Planner

Review API endpoints in `config/env.ts` and `eas.json`.

Identify HTTP endpoints blocked by iOS ATS.

Do not introduce broad insecure ATS exceptions.

Deliverable: API security and HTTPS blocker report.

### Task 59 — Integration audit (1 hour)
Agent: Senior Developer

Review authentication, CRM APIs, storage, notifications, analytics and communication integrations together.

Deliverable: Integration issue list and fixes within scope.

### Task 60 — iOS build verification (1 hour)
Agent: Configuration / Senior Developer

Run authorized compile/build verification.

Investigate build errors and report exact outcomes.

Do not launch the app or simulator.

Deliverable: Build verification report.

### Task 61 — Android protection audit (1 hour)
Agent: QA

Inspect Git diff and status.

Verify:
- No changes inside `android/`.
- No changes inside `native/android/`.
- No Android functionality changed through shared code.
- No unwanted dependency or configuration impact.

Deliverable: Android protection report.

### Task 62 — Final QA and release readiness (1 hour)
Agent: QA + Orchestrator

Review all completed work and outstanding issues.

Classify each feature as:
- Working and verified.
- Implemented but not runtime-tested.
- Partially supported.
- Blocked by external dependency.
- Not supported by iOS.

Deliverable: Final iOS release-readiness report.

---

## 4. Mandatory Hourly Reporting Template

After every one-hour task, the Orchestrator must send:

**Task ID and title:**

**Assigned agent:**

**Objective:**

**Work completed:**

**Files created/modified:**

**Android impact:** None / Issue found.

**Tests performed:**

**Result:** PASS / PARTIAL / BLOCKED.

**Remaining issues:**

**Next task:**

Do not start the next task if the current task has an unresolved issue that could affect its correctness or safety.

---

## 5. Task Execution Rules

- One active implementation task at a time unless tasks are genuinely independent and do not touch overlapping files.
- Agents may perform parallel read-only analysis.
- Do not let multiple agents edit the same file simultaneously.
- The Orchestrator must review all changes.
- If a task needs more than one hour, split it and preserve progress.
- Do not fabricate completion or test results.
- Record dependencies and external approvals separately.
- Do not commit or push.

---

## 6. Important Scope Boundaries

The following are excluded:
- Cellular SIM call recording.
- iPhone Phone app call-history access.
- Automatic cellular call duration/outcome sync.
- Android-style overlays.
- Default dialer replacement.
- Automatic SIM selection.
- Silent cellular dialing.
- VoIP/SIP/WebRTC/Asterisk implementation.

VoIP requires separate approval.

---

## 7. Final Goal

Deliver the BA-approved iOS CRM functionality while keeping Android unchanged.

The Orchestrator reports directly to the Project Owner after every task and waits for approval whenever a decision exceeds the approved scope.
