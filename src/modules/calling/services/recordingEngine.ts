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
  private listeners =
    new Set<RecordingEventCallback>();

  private nativeEventEmitter =
    CallRecordingModule
      ? new NativeEventEmitter(
          CallRecordingModule,
        )
      : null;

  async checkCaptureCapability(): Promise<boolean> {
    if (!CallRecordingModule) {
      throw new Error(
        'CallRecordingModule is not available.',
      );
    }

    return CallRecordingModule.canCaptureCallAudio();
  }

  async getPendingRecordings(): Promise<RecordingFile[]> {
    if (!CallRecordingModule) {
      throw new Error(
        'CallRecordingModule is not available.',
      );
    }

    return CallRecordingModule.getPendingRecordings();
  }

  subscribe(
    callback: RecordingEventCallback,
  ): () => void {
    this.listeners.add(callback);

    if (!this.nativeEventEmitter) {
      return () => {
        this.listeners.delete(callback);
      };
    }

    const subscriptions = [
      this.nativeEventEmitter.addListener(
        'recording-started',
        (event: RecordingEvent) => {
          callback(event);
        },
      ),

      this.nativeEventEmitter.addListener(
        'recording-stopped',
        (event: RecordingEvent) => {
          callback(event);
        },
      ),

      this.nativeEventEmitter.addListener(
        'speaker-route-changed',
        (event: RecordingEvent) => {
          callback(event);
        },
      ),
    ];

    return () => {
      this.listeners.delete(callback);

      subscriptions.forEach(
        subscription => subscription.remove(),
      );
    };
  }
}

export const recordingEngine =
  new RecordingEngine();