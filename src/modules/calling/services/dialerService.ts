import { NativeEventEmitter, NativeModules } from 'react-native';
import { PERMISSIONS, RESULTS, requestMultiple } from 'react-native-permissions';

import type { CallInfo } from '../types/calling.types';

const { DialerModule } = NativeModules;

type CallStateCallback = (call: CallInfo) => void;

const DIALER_PERMISSIONS = [
  PERMISSIONS.ANDROID.READ_PHONE_STATE,
  PERMISSIONS.ANDROID.READ_PHONE_NUMBERS,
  PERMISSIONS.ANDROID.CALL_PHONE,
  PERMISSIONS.ANDROID.ANSWER_PHONE_CALLS,
  PERMISSIONS.ANDROID.READ_CALL_LOG,
];

class DialerService {
  private nativeEventEmitter = DialerModule
    ? new NativeEventEmitter(DialerModule)
    : null;

  async isDefaultDialer(): Promise<boolean> {
    if (!DialerModule) {
      throw new Error('DialerModule is not available.');
    }
    return DialerModule.isDefaultDialer();
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    if (!DialerModule) {
      throw new Error('DialerModule is not available.');
    }
    return DialerModule.requestDefaultDialerRole();
  }

  async requestCallPermissions(): Promise<Record<string, boolean>> {
    const results = await requestMultiple(DIALER_PERMISSIONS);

    const grants: Record<string, boolean> = {};
    (Object.keys(results) as Array<keyof typeof results>).forEach((key) => {
      grants[key as string] = results[key] === RESULTS.GRANTED;
    });

    return grants;
  }

  subscribe(callback: CallStateCallback): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription = this.nativeEventEmitter.addListener(
      'dialer-call-state-changed',
      (event: CallInfo) => {
        callback(event);
      },
    );

    return () => {
      subscription.remove();
    };
  }
}

export const dialerService = new DialerService();