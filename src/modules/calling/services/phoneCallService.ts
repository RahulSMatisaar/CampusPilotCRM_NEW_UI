import {
  dialerService,
  type PhoneState,
  type PhoneStateEvent,
} from './dialerService';
import {
  callSyncService,
} from './callSyncService';
type CallDirection =
  | 'incoming'
  | 'outgoing'
  | 'unknown';

class PhoneCallService {
  private unsubscribePhoneState:
    (() => void) | null = null;

  private initialized = false;

  /**
   * This now represents whether a phone call is
   * currently known to be in progress from the
   * phone-state observer.
   *
   * It does NOT control recording.
   */
  private activeCall = false;

  private currentPhone = '';

  private currentCallType: CallDirection =
    'unknown';

  private lastState: PhoneState | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    this.initialized = true;

    this.unsubscribePhoneState =
      dialerService.subscribePhoneState(
        event => {
          void this.handlePhoneState(
            event,
          );
        },
      );
  }

  async dispose(): Promise<void> {
    this.unsubscribePhoneState?.();

    this.unsubscribePhoneState = null;

    this.initialized = false;

    this.resetCallState();
  }

  private async handlePhoneState(
    event: PhoneStateEvent,
  ): Promise<void> {
    const state =
      event.state;

    this.lastState =
      state;

    console.log(
      '[PhoneCallService]',
      JSON.stringify(event),
    );

    switch (state) {
      case 'ringing':
        await this.handleRinging(
          event,
        );
        break;

      case 'offhook':
        await this.handleOffhook(
          event,
        );
        break;

      case 'idle':
        await this.handleIdle();
        break;

      default:
        break;
    }
  }

  private async handleRinging(
    event: PhoneStateEvent,
  ): Promise<void> {
    /*
     * RINGING means an incoming cellular
     * call is being presented.
     *
     * We only track the call here.
     * Recording does NOT start here.
     */

    this.currentCallType =
      'incoming';

    if (
      event.phoneNumber &&
      event.phoneNumber.trim()
    ) {
      this.currentPhone =
        event.phoneNumber.trim();
    }

    this.activeCall = true;

    console.log(
      '[PhoneCallService] Incoming call detected',
      {
        phone:
          this.currentPhone,
        callType:
          this.currentCallType,
      },
    );
  }

  private async handleOffhook(
    event: PhoneStateEvent,
  ): Promise<void> {
    /*
     * OFFHOOK does NOT mean the remote party
     * has answered.
     *
     * It can occur while an outgoing call is
     * still dialing/connecting.
     *
     * Therefore this method ONLY updates
     * phone-call state.
     *
     * Recording is started by the native
     * CampusPilotInCallService when Android
     * reports Call.STATE_ACTIVE.
     */

    if (
      event.phoneNumber &&
      event.phoneNumber.trim()
    ) {
      this.currentPhone =
        event.phoneNumber.trim();
    }

    if (
      this.currentCallType ===
      'unknown'
    ) {
      this.currentCallType =
        'outgoing';
    }

    this.activeCall = true;

    console.log(
      '[PhoneCallService] Call offhook',
      {
        phone:
          this.currentPhone,
        callType:
          this.currentCallType,
      },
    );
  }

private async handleIdle(): Promise<void> {
  /*
   * IDLE means the phone-state observer
   * has returned to the idle state.
   *
   * Recording lifecycle is NOT handled here.
   *
   * For our current OEM-dialer flow, we first
   * complete the locally tracked call metadata.
   *
   * The recording itself will be matched in
   * the next recording-detection step.
   */

  console.log(
    '[PhoneCallService] Call idle',
  );

 const activeCall =
  callSyncService.getActiveOutgoingCall();

if (activeCall && this.activeCall) {
    const callEndedAt =
      new Date().toISOString();

    const startedAt =
      new Date(
        activeCall.callStartedAt,
      ).getTime();

    const endedAt =
      new Date(
        callEndedAt,
      ).getTime();

    const durationSeconds =
      Math.max(
        0,
        Math.round(
          (endedAt - startedAt) /
            1000,
        ),
      );

    callSyncService.completeCall(
      activeCall.id,
      callEndedAt,
      durationSeconds,
    );

    console.log(
      '[PhoneCallService] Call metadata completed',
      {
        callId:
          activeCall.id,

        leadId:
          activeCall.leadId,

        phone:
          activeCall.phoneNumber,

        callType:
          activeCall.callType,

        callStartedAt:
          activeCall.callStartedAt,

        callEndedAt,

        durationSeconds,
      },
    );
  } else {
    console.log(
      '[PhoneCallService] No pending outgoing call found',
    );
  }

  this.resetCallState();
}

  private resetCallState(): void {
    this.activeCall = false;

    this.currentPhone = '';

    this.currentCallType =
      'unknown';

    this.lastState = null;
  }

  isCallActive(): boolean {
    return this.activeCall;
  }

  getCurrentPhone(): string {
    return this.currentPhone;
  }

  getCurrentCallType(): CallDirection {
    return this.currentCallType;
  }

  getLastState(): PhoneState | null {
    return this.lastState;
  }
}

export const phoneCallService =
  new PhoneCallService();