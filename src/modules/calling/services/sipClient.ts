/**
 * Thin wrapper around sip.js + react-native-webrtc that talks to the
 * self-hosted Asterisk PBX over WebSocket/WebRTC (Path 2).
 *
 * This is deliberately the only file that imports sip.js directly —
 * callService.ts consumes it through a small event interface so the rest
 * of the calling module doesn't need to know anything about SIP.
 *
 * Requires (see package.json):
 *   - sip.js
 *   - react-native-webrtc  (+ the Expo config plugin, see app.json)
 */
import {
  Inviter,
  Invitation,
  Registerer,
  RegistererState,
  Session,
  SessionState,
  UserAgent,
  UserAgentOptions,
} from 'sip.js';

import { registerGlobals, MediaStream } from 'react-native-webrtc';

import { PBX_CONFIG } from '../config/pbxConfig';
import { SipCredentials, SipRegistrationStatus } from '../types/calling.types';

// react-native-webrtc doesn't ship browser globals by default; this patches
// RTCPeerConnection / navigator.mediaDevices onto `global` so sip.js's
// default (browser-oriented) SessionDescriptionHandler works unmodified.
registerGlobals();

type SipEventPayloads = {
  registrationStatus: SipRegistrationStatus;

  incomingCall: {
    from: string;
    displayName?: string;
  };

  callProgress: undefined;
  callEstablished: undefined;
  callEnded: undefined;

  callFailed: string;

  muteChanged: boolean;
  holdChanged: boolean;
};

type SipClientEvent = keyof SipEventPayloads;

type Listener<T> = (
  payload: T,
) => void;

class SipClient {
  private userAgent: UserAgent | null = null;
  private registerer: Registerer | null = null;
  private activeSession: Session | null = null;
private listeners = new Map<
  SipClientEvent,
  Set<Listener<SipEventPayloads[SipClientEvent]>>
>();
    private remoteAudioStream: MediaStream | null = null;

  on<K extends SipClientEvent>(
  event: K,
  cb: Listener<SipEventPayloads[K]>,
) {
  if (!this.listeners.has(event)) {
    this.listeners.set(
      event,
      new Set(),
    );
  }

  const listeners =
    this.listeners.get(event) as Set<
      Listener<SipEventPayloads[K]>
    >;

  listeners.add(cb);

  return () => {
    listeners.delete(cb);
  };
}

  private emit<K extends SipClientEvent>(
  event: K,
  payload: SipEventPayloads[K],
) {
  console.log(
    '[SIP]',
    event,
    payload,
  );

  const listeners =
    this.listeners.get(event) as
      | Set<Listener<SipEventPayloads[K]>>
      | undefined;

  listeners?.forEach(
    cb => cb(payload),
  );
}

  async connect(credentials: SipCredentials): Promise<void> {
    if (this.userAgent) {
      await this.disconnect();
    }

    const uri = UserAgent.makeURI(
      `sip:${credentials.sipUsername}@${credentials.sipDomain}`,
    );
    if (!uri) {
      throw new Error('Invalid SIP URI — check sipUsername/sipDomain.');
    }

    const options: UserAgentOptions = {
      uri,
      transportOptions: {
        server: credentials.wsUri || PBX_CONFIG.wsUri,
      },
      authorizationUsername: credentials.sipUsername,
      authorizationPassword: credentials.sipPassword,
      displayName: credentials.displayName,
      sessionDescriptionHandlerFactoryOptions: {
        constraints: { audio: true, video: false },
      },
    };

    this.userAgent = new UserAgent(options);

    this.userAgent.delegate = {
      onInvite: (invitation: Invitation) => {
        this.activeSession = invitation;
        this.bindSessionEvents(invitation);
     const remoteUser =
  invitation.remoteIdentity.uri.user;

if (!remoteUser) {
  console.warn(
    '[SIP] Incoming call has no remote phone number.',
  );

  return;
}

this.emit(
  'incomingCall',
  {
    from: remoteUser,
    displayName:
      invitation.remoteIdentity.displayName,
  },
);
      },
    };

    try {
  await this.userAgent.start();

  this.registerer =
    new Registerer(
      this.userAgent,
      {
        expires:
          PBX_CONFIG.reRegisterIntervalSec,
      },
    );

  this.registerer.stateChange.addListener(
    (
      state: RegistererState,
    ) => {
      const map: Record<
        RegistererState,
        SipRegistrationStatus
      > = {
        [RegistererState.Initial]:
          'unregistered',

        [RegistererState.Registered]:
          'registered',

        [RegistererState.Unregistered]:
          'unregistered',

        [RegistererState.Terminated]:
          'registration_failed',
      };

      this.emit(
        'registrationStatus',
        map[state],
      );
    },
  );

  this.emit(
    'registrationStatus',
    'registering',
  );

  await this.registerer.register();
} catch (error) {
  await this.userAgent.stop();

  this.userAgent = null;

  throw error;
}
}

  async disconnect(): Promise<void> {
    try {
      await this.hangup();
      await this.registerer?.unregister();
      await this.userAgent?.stop();
    } finally {
      this.registerer = null;
      this.userAgent = null;
      this.activeSession = null;
    }
  }

  /** Places an outbound call to a lead's phone number. */
  async placeCall(phoneNumber: string): Promise<void> {
    if (!this.userAgent) {
      throw new Error('SIP client not connected — call connect() first.');
    }

   const cleanedNumber =
  phoneNumber.replace(
    /[^\d+]/g,
    '',
  );

const target =
  UserAgent.makeURI(
    `sip:${cleanedNumber}@${PBX_CONFIG.sipDomain}`,
  );
    if (!target) throw new Error('Could not build target SIP URI.');

    const inviter = new Inviter(this.userAgent, target, {
      sessionDescriptionHandlerOptions: {
        constraints: { audio: true, video: false },
      },
    });

    this.activeSession = inviter;
    this.bindSessionEvents(inviter);

    await inviter.invite();
  }

  async answer(): Promise<void> {
    if (!this.activeSession || !(this.activeSession instanceof Invitation)) {
      throw new Error('No incoming call to answer.');
    }
    await (this.activeSession as Invitation).accept({
      sessionDescriptionHandlerOptions: {
        constraints: { audio: true, video: false },
      },
    });
  }

  async hangup(): Promise<void> {
    const session = this.activeSession;
    if (!session) return;

    switch (session.state) {
      case SessionState.Initial:
      case SessionState.Establishing:
        if (session instanceof Inviter) await session.cancel();
        else if (session instanceof Invitation) await session.reject();
        break;
      case SessionState.Established:
        await session.bye();
        break;
      default:
        break;
    }
    this.activeSession = null;
  }

  toggleMute(mute: boolean) {
    const pc = this.getPeerConnection();
    if (!pc) return;
   pc.getSenders().forEach(
  (sender: RTCRtpSender) => {
      if (sender.track && sender.track.kind === 'audio') {
        sender.track.enabled = !mute;
      }
    });
    this.emit('muteChanged', mute);
  }

  async toggleHold(hold: boolean) {
    if (!this.activeSession || this.activeSession.state !== SessionState.Established) return;

const sdh =
  (this.activeSession as any)
    ?.sessionDescriptionHandler; 
       if (sdh?.hold && sdh?.unhold) {
      hold ? await sdh.hold() : await sdh.unhold();
    }
    this.emit('holdChanged', hold);
  }

  sendDTMF(digit: string) 
  // TODO:
// Implement device speaker routing.
// This belongs to the native audio layer,
// not SIP.
  {
    const sdh: any = (this.activeSession as any)?.sessionDescriptionHandler;
    sdh?.sendDtmf?.(digit);
  }

  private getPeerConnection(): any {
    return (this.activeSession as any)?.sessionDescriptionHandler?.peerConnection ?? null;
  }
private bindSessionEvents(
  session: Session,
) {
    session.stateChange.addListener((state: SessionState) => {
      switch (state) {
        case SessionState.Establishing:
         this.emit(
  'callProgress',
  undefined,
);
          break;
        case SessionState.Established:
          this.captureRemoteStream(session);
       this.emit(
  'callEstablished',
  undefined,
);
          break;
      case SessionState.Terminated:
  this.emit('callEnded', undefined);
  this.activeSession = null;
  break;
        default:
          break;
      }
      if (
  state ===
    SessionState.Terminated &&
  session instanceof Inviter
) {
  this.emit(
    'callFailed',
    'Call terminated.',
  );
}
    });
  }

  private captureRemoteStream(session: Session) {
    const pc: any = (session as any).sessionDescriptionHandler?.peerConnection;
    if (!pc) return;
    const remoteStream = new MediaStream();
 pc.getReceivers().forEach(
  (
    receiver: RTCRtpReceiver,
  ) => {
    if (!receiver.track) {
      return;
    }

    const track =
      receiver.track as unknown as import(
        'react-native-webrtc'
      ).MediaStreamTrack;

    remoteStream.addTrack(track);
  },
);
    this.remoteAudioStream = remoteStream;
  }

 getRemoteAudioStream(): MediaStream | null {
  return this.remoteAudioStream;
}

// Singleton — one SIP registration per logged-in agent/device.
destroy() {
  this.listeners.clear();

  this.activeSession = null;

  this.registerer = null;

  this.userAgent = null;

  this.remoteAudioStream = null;
}
}


export const sipClient = new SipClient();
