import type {
  Middleware,
} from '@reduxjs/toolkit';

import {
  recordingEngine,
} from '../modules/calling/services/recordingEngine';

export const middleware: Middleware =
  _store =>
  next =>
  action => {
    const result =
      next(action);

    const actionType =
      typeof action === 'object' &&
      action !== null &&
      'type' in action &&
      typeof action.type === 'string'
        ? action.type
        : null;

    if (
      actionType ===
      'auth/loginSuccess'
    ) {
      void recordingEngine
        .setUserAuthenticated(true)
        .catch(error => {
          console.warn(
            '[RecordingMiddleware] Failed to set authenticated storage state:',
            error,
          );
        });
    }

    if (
      actionType ===
      'auth/logout'
    ) {
      void recordingEngine
        .setUserAuthenticated(false)
        .catch(error => {
          console.warn(
            '[RecordingMiddleware] Failed to clear authenticated storage state:',
            error,
          );
        });
    }

    return result;
  };