# Calling Module — Asterisk (Path 2) Integration

This implements the self-hosted VoIP calling path from the SRS (Section 5.2)
and the Asterisk vs. FreeSWITCH decision — Asterisk is the PBX this module
targets.

## What was added

| File | Purpose |
|---|---|
| `types/calling.types.ts` | Extended `CallInfo` with VoIP-specific fields (provider, mute/hold state, sipCallId); added `SipCredentials`, `CallActionDefinition`. |
| `config/pbxConfig.ts` | Asterisk WebSocket URI / SIP domain, read from env vars. |
| `services/sipClient.ts` | Low-level sip.js + react-native-webrtc wrapper. The only file that talks SIP directly. |
| `services/callService.ts` | High-level orchestration UI calls into — `placeCall(lead)`, `hangUp()`, `toggleMute()`, etc. Dispatches Redux actions. |
| `store/slices/callSlice.ts` | Redux state for the active call, added to `rootReducer`. |
| `utils/callUtils.ts` | `formatDuration()`, call-status helpers. |
| `constants/callActions.ts` | Button definitions for in-call controls. |
| `components/InCallControls.tsx` | New — mute/hold/speaker/keypad/hangup UI shown while a call is live. |
| `components/CallDialog.tsx` | Now switches between `InCallControls` (live call) and the existing `CallActionButtons` (post-call save), and feeds live duration into `CallerInfo`. |
| `screens/CallingScreen.tsx` | Mount point — renders `CallOverlay` from Redux call state. Mount once near the navigation root. |

## How to place a call from anywhere in the app

```tsx
import { callService } from '../../calling/services/callService';

<Button title="Call" onPress={() => callService.placeCall(lead)} />
```

That's the whole Path 2 entry point — lead is already known, so linking the
resulting recording to the correct lead is exact (FRD FR-07), unlike Path 1
where a device-side recording gets matched to a lead by phone number after
the call ends.

## Setup still required (not code — infrastructure/config)

1. **Install native deps**: `sip.js`, `react-native-webrtc` (added to
   `package.json`), and rebuild the native app (`expo prebuild` /
   `expo run:android`) since `react-native-webrtc` needs native linking —
   it will not work in Expo Go.
2. **Asterisk PBX**: configure `res_pjsip` with a WebSocket transport
   (`transport-wss`), one SIP endpoint per agent, and `MixMonitor` in the
   dialplan for recording (per the SRS).
3. **Env vars**: set `EXPO_PUBLIC_ASTERISK_WSS_URI` and
   `EXPO_PUBLIC_ASTERISK_SIP_DOMAIN` for each build environment.
4. **Issue SIP credentials per agent** server-side, and call
   `callService.storeCredentials(...)` after login (mirroring how the
   existing auth token is stored) so `callService.initialize()` can
   register with Asterisk on app start.
5. **Speaker routing and DTMF keypad UI** are stubbed in `CallDialog.tsx`
   with clear TODO comments — `callService.sendDigit()` is ready to wire
   up once a keypad modal exists.

## Not touched

Path 1 (Android Enterprise / on-device recording) is unaffected — this is
purely the Path 2 addition, and both can coexist since `CallInfo.provider`
distinguishes an Asterisk call from a native device call.
