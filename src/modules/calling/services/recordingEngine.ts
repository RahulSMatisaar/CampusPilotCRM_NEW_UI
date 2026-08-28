import {
  NativeEventEmitter,
  NativeModules,
} from 'react-native';

import type {
  RecordingEvent,
  RecordingFile,
} from '../types/calling.types';

type RecordingEventCallback = (
  event: RecordingEvent,
) => void;

const {
  CallRecordingModule,
} = NativeModules;

class RecordingEngine {
  private nativeEventEmitter =
    CallRecordingModule
      ? new NativeEventEmitter(
          CallRecordingModule,
        )
      : null;

  private requireModule() {
    if (!CallRecordingModule) {
      throw new Error(
        'CallRecordingModule is not available. ' +
          'Use a native Android build, not Expo Go.',
      );
    }

    return CallRecordingModule;
  }
  async initializeStorage(): Promise<boolean> {
  return this.requireModule().initializeRecordingStorage();
}

  async setUserAuthenticated(
    authenticated: boolean,
  ): Promise<boolean> {
    return this.requireModule()
      .setUserAuthenticated(
        authenticated,
      );
  }

  async isUserAuthenticated(): Promise<boolean> {
    return this.requireModule()
      .isUserAuthenticated();
  }

  async getCurrentRecordingDirectory(): Promise<string> {
    return this.requireModule()
      .getCurrentRecordingDirectory();
  }

  async checkCaptureCapability(): Promise<boolean> {
    return this.requireModule()
      .canCaptureCallAudio();
  }

  async startRecording(
    phone: string,
    callType: 'incoming' | 'outgoing',
  ): Promise<boolean> {
    return this.requireModule()
      .startRecording(
        phone,
        callType,
      );
  }

  async stopRecording(): Promise<boolean> {
    return this.requireModule()
      .stopRecording();
  }

  async isRecording(): Promise<boolean> {
    return this.requireModule()
      .isRecording();
  }

  async getCurrentCapturePath(): Promise<string> {
    return this.requireModule()
      .getCurrentCapturePath();
  }

  async getPendingRecordings(): Promise<
    RecordingFile[]
  > {
    return this.requireModule()
      .getPendingRecordings();
  }

  subscribe(
    callback: RecordingEventCallback,
  ): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscriptions = [
      this.nativeEventEmitter.addListener(
        'recording-started',
        (
          event: RecordingEvent,
        ) => {
          callback(event);
        },
      ),

      this.nativeEventEmitter.addListener(
        'recording-stopped',
        (
          event: RecordingEvent,
        ) => {
          callback(event);
        },
      ),

      this.nativeEventEmitter.addListener(
        'speaker-route-changed',
        (
          event: RecordingEvent,
        ) => {
          callback(event);
        },
      ),

      this.nativeEventEmitter.addListener(
        'recording-error',
        (
          event: RecordingEvent,
        ) => {
          callback(event);
        },
      ),
    ];

    return () => {
      subscriptions.forEach(
        subscription =>
          subscription.remove(),
      );
    };
  }
}

export const recordingEngine =
  new RecordingEngine();