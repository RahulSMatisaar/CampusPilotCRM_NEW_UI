import {
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';
import Constants from 'expo-constants';

import {
  AppUpdateType,
  InstallStatus,
  UpdateAvailability,
  type CheckUpdateResult,
  type InAppUpdateInfo,
  type InstallStatusEvent,
  type SmartUpdatePolicy,
} from '../types';
import { inAppUpdateStorage } from './inAppUpdateStorage';

const { InAppUpdateModule } = NativeModules;

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
  packageName: string;
}

export interface InAppUpdateUiState {
  isChecking: boolean;
  policy: SmartUpdatePolicy;
  updateInfo: InAppUpdateInfo | null;
  appVersion: AppVersionInfo | null;
  // Optional modal (Priority 0–1)
  isOptionalModalVisible: boolean;
  // Flexible progress snackbar (Priority 2–3)
  isSnackbarVisible: boolean;
  isDownloading: boolean;
  downloadPercent: number; // 0 to 100
  isDownloaded: boolean;
  errorMessage: string | null;
  manualCheckMessage: string | null;
}

type StateListener = (state: InAppUpdateUiState) => void;

class InAppUpdateService {
  private eventEmitter: NativeEventEmitter | null = null;
  private stateListeners: Set<StateListener> = new Set();
  private isManualCheckInProgress = false;

  private currentState: InAppUpdateUiState = {
    isChecking: false,
    policy: 'none',
    updateInfo: null,
    appVersion: null,
    isOptionalModalVisible: false,
    isSnackbarVisible: false,
    isDownloading: false,
    downloadPercent: 0,
    isDownloaded: false,
    errorMessage: null,
    manualCheckMessage: null,
  };

  constructor() {
    if (Platform.OS === 'android' && InAppUpdateModule) {
      this.eventEmitter = new NativeEventEmitter(InAppUpdateModule);
      this.eventEmitter.addListener(
        'onInstallStatusChanged',
        this.handleInstallStatusUpdate,
      );
    }
  }

  /**
   * Subscribes a listener to UI state changes.
   */
  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.currentState);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private updateState(partial: Partial<InAppUpdateUiState>) {
    this.currentState = { ...this.currentState, ...partial };
    this.stateListeners.forEach((listener) => {
      try {
        listener(this.currentState);
      } catch (e) {
        console.warn('[InAppUpdate] Error in state listener:', e);
      }
    });
  }

  public getState(): InAppUpdateUiState {
    return this.currentState;
  }

  /**
   * Native event listener for install state transitions.
   */
  private handleInstallStatusUpdate = (event: InstallStatusEvent) => {
    const { installStatus, bytesDownloaded, totalBytesToDownload, installErrorCode } = event;

    if (installStatus === InstallStatus.DOWNLOADING) {
      const percent =
        totalBytesToDownload > 0
          ? Math.min(100, Math.round((bytesDownloaded / totalBytesToDownload) * 100))
          : 0;

      this.updateState({
        isSnackbarVisible: true,
        isDownloading: true,
        downloadPercent: percent,
        isDownloaded: false,
        errorMessage: null,
      });
    } else if (installStatus === InstallStatus.DOWNLOADED) {
      this.updateState({
        isSnackbarVisible: true,
        isDownloading: false,
        downloadPercent: 100,
        isDownloaded: true,
        errorMessage: null,
      });
    } else if (installStatus === InstallStatus.FAILED) {
      this.updateState({
        isSnackbarVisible: true,
        isDownloading: false,
        downloadPercent: 0,
        isDownloaded: false,
        errorMessage: `Update download failed (code: ${installErrorCode})`,
      });
    } else if (installStatus === InstallStatus.CANCELED) {
      this.updateState({
        isSnackbarVisible: false,
        isDownloading: false,
        downloadPercent: 0,
        isDownloaded: false,
        errorMessage: null,
      });
    }
  };

  /**
   * Evaluates the smart policy based on Google Play priority and staleness.
   * Priority 0–1: Optional update with Update Now & Later.
   * Priority 2–3: Flexible background download with progress & Install Now.
   * Priority 4–5: Mandatory immediate update.
   */
  public resolvePolicy(info: InAppUpdateInfo): SmartUpdatePolicy {
    if (info.updateAvailability !== UpdateAvailability.AVAILABLE) {
      return 'none';
    }

    const priority = info.updatePriority;

    if (priority >= 4) {
      return 'mandatory';
    }

    if (priority >= 2) {
      return 'flexible';
    }

    return 'optional';
  }

  /**
   * Queries Google Play for available in-app updates.
   * Safe fallback for iOS, sideloaded builds, offline mode, or missing Google Play.
   */
  public async checkForUpdate(): Promise<CheckUpdateResult> {
    if (Platform.OS !== 'android' || !InAppUpdateModule) {
      return { isAvailable: false, policy: 'none', info: null };
    }

    try {
      this.updateState({ isChecking: true });
      const rawInfo: InAppUpdateInfo = await InAppUpdateModule.checkForUpdate();

      if (rawInfo.updateAvailability === UpdateAvailability.AVAILABLE) {
        const policy = this.resolvePolicy(rawInfo);
        this.updateState({
          isChecking: false,
          updateInfo: rawInfo,
          policy,
        });
        return { isAvailable: true, policy, info: rawInfo };
      }

      this.updateState({
        isChecking: false,
        updateInfo: rawInfo,
        policy: 'none',
      });
      return { isAvailable: false, policy: 'none', info: rawInfo };
    } catch (error: any) {
      console.warn('[InAppUpdate] Check for update failed:', error?.message);
      this.updateState({ isChecking: false });
      return {
        isAvailable: false,
        policy: 'none',
        info: null,
        error: error?.message || 'Update check failed',
      };
    }
  }

  /**
   * Reads dynamic application version information directly from the Android PackageManager.
   * Does not hardcode version strings.
   */
  public async getAppVersionInfo(): Promise<AppVersionInfo> {
    if (this.currentState.appVersion) {
      return this.currentState.appVersion;
    }

    if (Platform.OS === 'android' && InAppUpdateModule?.getAppVersion) {
      try {
        const nativeInfo: AppVersionInfo = await InAppUpdateModule.getAppVersion();
        this.updateState({ appVersion: nativeInfo });
        return nativeInfo;
      } catch (e) {
        console.warn('[InAppUpdate] getAppVersion failed, falling back:', e);
      }
    }

    const constants = InAppUpdateModule?.getConstants ? InAppUpdateModule.getConstants() : {};
    const fallback: AppVersionInfo = {
      versionName:
        constants?.CURRENT_VERSION_NAME ??
        Constants.nativeAppVersion ??
        Constants.expoConfig?.version ??
        '1.0.0',
      versionCode:
        constants?.CURRENT_VERSION_CODE && constants.CURRENT_VERSION_CODE > 0
          ? constants.CURRENT_VERSION_CODE
          : Constants.nativeBuildVersion
          ? parseInt(Constants.nativeBuildVersion, 10)
          : 1,
      packageName: constants?.APPLICATION_ID ?? 'com.matisaar.campuspilotcrm',
    };

    this.updateState({ appVersion: fallback });
    return fallback;
  }

  /**
   * Manual update check triggered by user action (e.g. from Settings screen).
   * Debounced, prevents multiple concurrent requests, and resolves smart policy.
   */
  public async checkUpdateManual(): Promise<{
    isAvailable: boolean;
    policy: SmartUpdatePolicy;
    info: InAppUpdateInfo | null;
    message: string;
  }> {
    if (this.isManualCheckInProgress) {
      return {
        isAvailable: false,
        policy: 'none',
        info: null,
        message: 'Checking for updates...',
      };
    }

    this.isManualCheckInProgress = true;
    this.updateState({ isChecking: true, manualCheckMessage: null, errorMessage: null });

    try {
      const { isAvailable, policy, info, error } = await this.checkForUpdate();

      if (error) {
        const msg = error.toLowerCase().includes('not available') || error.toLowerCase().includes('fail')
          ? 'Google Play update service is unreachable. If this is a test build, install from a Google Play track.'
          : error;
        this.updateState({ manualCheckMessage: msg, errorMessage: msg });
        return {
          isAvailable: false,
          policy: 'none',
          info: null,
          message: msg,
        };
      }

      if (!isAvailable || !info) {
        const msg = "You're using the latest version of LeadNest.";
        this.updateState({ manualCheckMessage: msg });
        return {
          isAvailable: false,
          policy: 'none',
          info: null,
          message: msg,
        };
      }

      // If update is already downloaded and ready to install
      if (info.installStatus === InstallStatus.DOWNLOADED) {
        const msg = 'Update is downloaded and ready to install.';
        this.updateState({
          isSnackbarVisible: true,
          isDownloaded: true,
          downloadPercent: 100,
          manualCheckMessage: msg,
        });
        return {
          isAvailable: true,
          policy,
          info,
          message: msg,
        };
      }

      if (policy === 'mandatory') {
        const msg = 'Critical mandatory update required.';
        this.updateState({ manualCheckMessage: msg });
        await this.startImmediateUpdate();
        return {
          isAvailable: true,
          policy: 'mandatory',
          info,
          message: msg,
        };
      }

      if (policy === 'flexible') {
        const msg = `New update (version ${info.availableVersionCode}) is available. Starting background download...`;
        this.updateState({ manualCheckMessage: msg });
        await this.startFlexibleUpdate();
        return {
          isAvailable: true,
          policy: 'flexible',
          info,
          message: msg,
        };
      }

      if (policy === 'optional') {
        const msg = `New update (version ${info.availableVersionCode}) is available.`;
        this.updateState({ isOptionalModalVisible: true, manualCheckMessage: msg });
        return {
          isAvailable: true,
          policy: 'optional',
          info,
          message: msg,
        };
      }

      const defaultMsg = "You're using the latest version of LeadNest.";
      this.updateState({ manualCheckMessage: defaultMsg });
      return {
        isAvailable: false,
        policy: 'none',
        info: null,
        message: defaultMsg,
      };
    } finally {
      this.isManualCheckInProgress = false;
      this.updateState({ isChecking: false });
    }
  }

  /**
   * Starts an immediate (hard) blocking update via Google Play.
   */
  public async startImmediateUpdate(): Promise<boolean> {
    if (Platform.OS !== 'android' || !InAppUpdateModule) return false;

    try {
      const result = await InAppUpdateModule.startUpdate(AppUpdateType.IMMEDIATE);
      return result === 'RESULT_OK';
    } catch (error: any) {
      console.warn('[InAppUpdate] startImmediateUpdate error:', error?.message);
      return false;
    }
  }

  /**
   * Starts a flexible (soft/background) update via Google Play.
   */
  public async startFlexibleUpdate(): Promise<boolean> {
    if (Platform.OS !== 'android' || !InAppUpdateModule) return false;

    try {
      this.updateState({
        isOptionalModalVisible: false,
        isSnackbarVisible: true,
        isDownloading: true,
        downloadPercent: 0,
      });

      const result = await InAppUpdateModule.startUpdate(AppUpdateType.FLEXIBLE);
      return result === 'RESULT_OK' || result === 'SIMULATED_STARTED';
    } catch (error: any) {
      console.warn('[InAppUpdate] startFlexibleUpdate error:', error?.message);
      this.updateState({
        isSnackbarVisible: false,
        isDownloading: false,
        errorMessage: error?.message,
      });
      return false;
    }
  }

  /**
   * Completes a flexible update by restarting the app and installing it.
   */
  public async completeUpdate(): Promise<void> {
    if (Platform.OS !== 'android' || !InAppUpdateModule) return;

    try {
      await InAppUpdateModule.completeUpdate();
    } catch (error: any) {
      console.warn('[InAppUpdate] completeUpdate error:', error?.message);
    }
  }

  /**
   * Resumes an interrupted immediate update (e.g. user backgrounded app during mandatory update).
   */
  public async resumeImmediateUpdateIfInProgress(): Promise<boolean> {
    if (Platform.OS !== 'android' || !InAppUpdateModule) return false;

    try {
      return await InAppUpdateModule.resumeImmediateUpdateIfInProgress();
    } catch (error: any) {
      console.warn('[InAppUpdate] resumeImmediateUpdate error:', error?.message);
      return false;
    }
  }

  /**
   * Handles app launch lifecycle:
   * 1. Checks if an immediate update is already in progress and resumes it.
   * 2. Checks Google Play for new updates.
   * 3. Applies the smart policy (mandatory vs flexible vs optional with cooldown).
   */
  public async handleAppLaunch(): Promise<void> {
    if (Platform.OS !== 'android') return;

    // First attempt to resume an immediate update if in progress
    const resumed = await this.resumeImmediateUpdateIfInProgress();
    if (resumed) {
      return;
    }

    const { isAvailable, policy, info } = await this.checkForUpdate();
    if (!isAvailable || !info) {
      return;
    }

    // If update is already downloaded and ready to install
    if (info.installStatus === InstallStatus.DOWNLOADED) {
      this.updateState({
        isSnackbarVisible: true,
        isDownloaded: true,
        downloadPercent: 100,
      });
      return;
    }

    switch (policy) {
      case 'mandatory': {
        // Priority 4–5: Always prompt immediately
        await this.startImmediateUpdate();
        break;
      }
      case 'flexible': {
        // Priority 2–3: Start flexible background download with cooldown protection
        if (!inAppUpdateStorage.isDismissedRecently(info.availableVersionCode)) {
          inAppUpdateStorage.recordPrompted();
          await this.startFlexibleUpdate();
        }
        break;
      }
      case 'optional': {
        // Priority 0–1: Check cooldown before prompting with "Update Now" / "Later"
        if (!inAppUpdateStorage.isDismissedRecently(info.availableVersionCode)) {
          this.updateState({ isOptionalModalVisible: true });
        }
        break;
      }
      default:
        break;
    }
  }

  /**
   * Handles foreground resume lifecycle (background -> active):
   * 1. Resumes interrupted immediate update if in progress.
   * 2. If flexible update finished downloading while in background, displays "Install Now".
   * 3. If mandatory update is pending, re-triggers it.
   */
  public async handleAppResume(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const resumed = await this.resumeImmediateUpdateIfInProgress();
    if (resumed) {
      return;
    }

    // Refresh update status
    const { isAvailable, policy, info } = await this.checkForUpdate();
    if (!isAvailable || !info) {
      return;
    }

    if (info.installStatus === InstallStatus.DOWNLOADED) {
      this.updateState({
        isSnackbarVisible: true,
        isDownloaded: true,
        downloadPercent: 100,
      });
      return;
    }

    if (policy === 'mandatory') {
      await this.startImmediateUpdate();
    }
  }

  /**
   * User dismisses the optional update modal ("Later").
   */
  public dismissOptionalModal(): void {
    if (this.currentState.updateInfo?.availableVersionCode) {
      inAppUpdateStorage.recordDismissal(
        this.currentState.updateInfo.availableVersionCode,
      );
    }
    this.updateState({ isOptionalModalVisible: false });
  }

  /**
   * User dismisses the flexible progress snackbar.
   */
  public dismissSnackbar(): void {
    this.updateState({ isSnackbarVisible: false });
  }

  // --- Debug Testing Simulation API ---

  public async enableDebugSimulation(
    priority: number = 3,
    stalenessDays: number = 0,
    updateType: AppUpdateType = AppUpdateType.FLEXIBLE,
  ): Promise<boolean> {
    if (Platform.OS !== 'android' || !InAppUpdateModule?.enableDebugSimulation) {
      return false;
    }
    try {
      await InAppUpdateModule.enableDebugSimulation(
        true,
        priority,
        stalenessDays,
        updateType,
      );
      return true;
    } catch {
      return false;
    }
  }

  public async simulateDownloadProgress(percent: number): Promise<void> {
    if (InAppUpdateModule?.simulateDownloadProgress) {
      await InAppUpdateModule.simulateDownloadProgress(percent);
    }
  }

  public async simulateDownloadComplete(): Promise<void> {
    if (InAppUpdateModule?.simulateDownloadComplete) {
      await InAppUpdateModule.simulateDownloadComplete();
    }
  }

  public async simulateDownloadFailure(errorCode: number = 100): Promise<void> {
    if (InAppUpdateModule?.simulateDownloadFailure) {
      await InAppUpdateModule.simulateDownloadFailure(errorCode);
    }
  }
}

export const inAppUpdateService = new InAppUpdateService();
