# Calling Module — OEM Call Recording Sync & Dialer Integration

This module orchestrates native device calling, phone state detection, Android system overlay integration, and OEM Call Recording Sync for CampusPilot CRM.

## Directory Structure

```text
src/modules/calling/
├── README.md
├── screens/
│   └── DialerGateScreen.tsx        # Permissions & default dialer onboarding screen
├── services/
│   ├── dialerService.ts            # Native bridge to Android DialerModule
│   ├── phoneCallService.ts         # Phone state observer & call lifecycle manager
│   ├── leadCallService.ts          # Outgoing call trigger from Lead UI
│   ├── recordingDetector.ts        # MediaStore polling for OEM call recordings
│   ├── callSyncService.ts          # Backend API upload & call log sync engine
│   └── callSyncStorage.ts          # MMKV persistence for call sync records
├── types/
│   ├── calling.types.ts            # Core call info, lead types, and re-exported sync types
│   └── callSync.types.ts           # Sync status and record contracts
└── utils/
    └── callDateUtils.ts            # Local timezone-safe ISO datetime formatters
```

## Architecture

1. **Native Calling & Telecom Integration**:
   - `dialerService.ts`: Communicates with native `DialerModule.kt` to manage Android telephony permissions, overlay permission, default dialer checks, and MediaStore audio recording queries.
   - `phoneCallService.ts`: Subscribes to telephony state changes (`ringing`, `offhook`, `idle`), looks up leads, controls the native floating overlay (`ongoing`, `ended`), and initiates sync upon call completion.
   - `leadCallService.ts`: Entry point for initiating an outgoing call to a lead from CRM action buttons. Pre-creates the pending call record, shows the overlay, and launches the dialer.

2. **OEM Call Recording Sync**:
   - `recordingDetector.ts`: Polls the Android MediaStore via `dialerService.getRecentAudioRecordings()` to detect recordings produced by the device's OEM dialer (e.g. Samsung, Xiaomi, OnePlus, Google Pixel).
   - `callSyncService.ts`: Matches detected audio files to completed calls and uploads audio along with call metadata to `/api/call-details/save-with-audio`.
   - `callSyncStorage.ts`: Persists queue state to MMKV across app restarts.

3. **Remote Call (web CRM "Call" → this phone)**:
   - `mobileCallingSession.ts`: while logged in, registers this installation (`deviceIdentity.ts`) with its FCM token at `/api/mobile-devices/register`, connects to CallingHub, and sends heartbeats. On logout it unregisters, so the web shows "mobile not available".
   - `src/realtime/signalr.ts`: CallingHub client (`TriggerCall` event, `Heartbeat()`).
   - `pushNotificationService.ts`: React Native Firebase messaging (token, foreground messages, and the background/headless handler registered in `index.ts`). Push is disabled cleanly when the build has no `google-services.json`.
   - `remoteCallService.ts`: handles each call request once (it can arrive over SignalR and FCM). It places the call through `leadCallService.startCall(lead, { direct: true })`, or shows a "Tap to call" notification when Android does not allow a background start, and reports progress to `/api/mobile-calls/{id}/ack`.
   - Native: `DialerModule.placeCall` (`ACTION_CALL` when `CALL_PHONE` is granted, otherwise `ACTION_DIAL`) and `showCallRequestNotification` (tap → `overlay_action = RemoteCall`).
   - Full design: `EduPlatformAPI/Docs/MobileCallTrigger/`.
   - Native Kotlin (`DialerModule`, overlay, telecom services) lives in `native/android/` and is copied into the generated `android/` project on prebuild. See `native/README.md`.

4. **In-Call Overlay**:
   - Displayed natively via Android `CampusPilotOverlayService.kt` (system alert window), enabling the overlay to float over any native phone dialer. Interactive button actions navigate to React Native screens (`AddLead`, `LeadDetails`, etc.) via `App.tsx`.
