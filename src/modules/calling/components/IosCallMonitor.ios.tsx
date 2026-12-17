import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useSelector } from 'react-redux';
import { store, type RootState } from '../../../store';
import {
  iosCallSession,
  type PendingIosCall,
} from '../services/iosCallSession.ios';
import CallDispositionModal from './CallDispositionModal.ios';

const FOREGROUND_SETTLE_MS = 350;
const CANCEL_THRESHOLD_MS = 4000;

/**
 * Monitors iOS AppState transitions for pending `tel:` calls and explicit manual
 * disposition triggers, opening `CallDispositionModal` once the app settles in
 * the foreground.
 */
export default function IosCallMonitor() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const [activeSession, setActiveSession] = useState<PendingIosCall | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const openModalForSession = useCallback(
    (session: PendingIosCall) => {
      clearSettleTimer();
      iosCallSession.clearPendingCallIfMatch(session.callId);
      setActiveSession(session);
      setModalVisible(true);
    },
    [clearSettleTimer],
  );

  const handleClose = useCallback(() => {
    if (activeSession) {
      iosCallSession.clearPendingCallIfMatch(activeSession.callId);
    }
    setModalVisible(false);
    setActiveSession(null);
  }, [activeSession]);

  useEffect(() => {
    if (!isAuthenticated) {
      clearSettleTimer();
      iosCallSession.clearPendingCall();
      setModalVisible(false);
      setActiveSession(null);
    }
  }, [isAuthenticated, clearSettleTimer]);

  useEffect(() => {
    const unsubscribeTrigger = iosCallSession.subscribeDispositionTrigger(
      session => {
        if (!store.getState().auth.isAuthenticated) {
          return;
        }
        openModalForSession(session);
      },
    );

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background') {
        clearSettleTimer();
        iosCallSession.markBackgrounded();
        return;
      }

      if (nextState !== 'active') {
        return;
      }

      const pending = iosCallSession.getPendingCall();
      if (!pending || pending.source === 'manual') {
        return;
      }

      if (!store.getState().auth.isAuthenticated) {
        iosCallSession.clearPendingCall();
        return;
      }

      const elapsedMs = Date.now() - pending.startedAtMs;
      if (pending.sawBackground || elapsedMs >= CANCEL_THRESHOLD_MS) {
        clearSettleTimer();
        const targetCallId = pending.callId;
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          if (
            AppState.currentState !== 'active' ||
            !store.getState().auth.isAuthenticated
          ) {
            return;
          }
          const latest = iosCallSession.getPendingCall();
          if (!latest || latest.callId !== targetCallId) {
            return;
          }
          openModalForSession(latest);
        }, FOREGROUND_SETTLE_MS);
      } else {
        // User returned from inactive -> active quickly without backgrounding
        // (cancelled the Apple `tel:` confirmation sheet).
        iosCallSession.clearPendingCallIfMatch(pending.callId);
      }
    };

    const appStateSubscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      clearSettleTimer();
      unsubscribeTrigger();
      appStateSubscription.remove();
    };
  }, [clearSettleTimer, openModalForSession]);

  return (
    <CallDispositionModal
      visible={modalVisible}
      session={activeSession}
      onClose={handleClose}
    />
  );
}
