import * as SecureStore from 'expo-secure-store';

import { store } from '../../../store';

import {
  callStarted,
  callUpdated,
  callEnded,
  overlayClosed,
  setRegistrationStatus,
} from '../../../store/slices/callSlice';

import { sipClient } from './sipClient';

import type {
  CallLead,
  SipCredentials,
} from '../types/calling.types';

const SIP_KEY =
  'campuspilot_sip_credentials';

class CallService {
  private initialized = false;

  async initialize() {
    if (this.initialized) {
      return;
    }

    const credentials =
      await this.getCredentials();

    if (credentials) {
      await sipClient.connect(
        credentials,
      );
    }

    this.registerEvents();

    this.initialized = true;
  }

  async storeCredentials(
    credentials: SipCredentials,
  ) {
    await SecureStore.setItemAsync(
      SIP_KEY,
      JSON.stringify(credentials),
    );
  }

  async clearCredentials() {
    await SecureStore.deleteItemAsync(
      SIP_KEY,
    );

    await sipClient.disconnect();
  }

  private async getCredentials(): Promise<SipCredentials | null> {
    const value =
      await SecureStore.getItemAsync(
        SIP_KEY,
      );

    if (!value) {
      return null;
    }

    return JSON.parse(value);
  }

  private registerEvents() {
    sipClient.on(
      'registrationStatus',
      status => {
        store.dispatch(
          setRegistrationStatus(
            status,
          ),
        );
      },
    );

    sipClient.on(
      'incomingCall',
      payload => {
        store.dispatch(
          callStarted({
            call: {
              phone:
                payload?.from ??
                '',

              callerName:
                payload?.displayName,

              callType:
                'incoming',

              callStatus:
                'ringing',

              provider:
                'asterisk',
            },

            lead: null,
          }),
        );
      },
    );

    sipClient.on(
      'callEstablished',
      () => {
        store.dispatch(
          callUpdated({
            callStatus:
              'ongoing',
          }),
        );
      },
    );

    sipClient.on(
      'callEnded',
      () => {
        store.dispatch(
          callEnded(),
        );
      },
    );
  }
}

export const callService =
  new CallService();