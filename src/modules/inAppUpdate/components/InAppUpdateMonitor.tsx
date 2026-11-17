import React, { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  inAppUpdateService,
  type InAppUpdateUiState,
} from '../services/inAppUpdateService';
import { InAppUpdateModal } from './InAppUpdateModal';
import { InAppUpdateSnackbar } from './InAppUpdateSnackbar';

export const InAppUpdateMonitor: React.FC = () => {
  const [uiState, setUiState] = useState<InAppUpdateUiState>(() =>
    inAppUpdateService.getState(),
  );

  useEffect(() => {
    // 1. Subscribe to service state changes
    const unsubscribe = inAppUpdateService.subscribeState(setUiState);

    // 2. Trigger initial check / resume on app launch
    void inAppUpdateService.handleAppLaunch();

    // 3. Monitor app state transitions (background -> active)
    let currentAppState = AppState.currentState;
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        if (
          currentAppState.match(/inactive|background/) &&
          nextAppState === 'active'
        ) {
          void inAppUpdateService.handleAppResume();
        }
        currentAppState = nextAppState;
      },
    );

    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, []);

  return (
    <>
      {/* Priority 0–1 Optional Update Modal */}
      <InAppUpdateModal
        visible={uiState.isOptionalModalVisible}
        versionCode={uiState.updateInfo?.availableVersionCode}
        onUpdate={() => {
          void inAppUpdateService.startFlexibleUpdate();
        }}
        onLater={() => {
          inAppUpdateService.dismissOptionalModal();
        }}
      />

      {/* Priority 2–3 Flexible Download Progress & Install Snackbar */}
      <InAppUpdateSnackbar
        visible={uiState.isSnackbarVisible}
        isDownloading={uiState.isDownloading}
        downloadPercent={uiState.downloadPercent}
        isDownloaded={uiState.isDownloaded}
        errorMessage={uiState.errorMessage}
        onInstall={() => {
          void inAppUpdateService.completeUpdate();
        }}
        onDismiss={() => {
          inAppUpdateService.dismissSnackbar();
        }}
      />
    </>
  );
};
